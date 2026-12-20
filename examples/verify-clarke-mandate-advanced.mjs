/**
 * Read-only GenLayer Testnet Clarke Mandate Registry v3 verification example.
 *
 * Reuses the dual-freshness, finalized gen_call methodology from https://judiciary.dev:
 * - Reads live mandate state via gen_call (status: "finalized", pinned blockNumber)
 * - Verifies independent rollup freshness (strict maxLag = 12) before and after reads
 * - Verifies chain ID, genesis hash fingerprint, AddressManager, contract version, and deploymentId
 * - Independently verifies consensus finality of the renewal transaction (status 7, Finalized)
 * - Reconciles the finalized renewal calldata against the live mandate state
 * - Fails explicitly on any RPC, identity, freshness, finality, or reconciliation error
 * - Never substitutes cached or hardcoded mandate state for live RPC data
 * - No wallet, private key, write transactions, or localhost probing
 *
 * Setup & Usage (Node.js 18+):
 *   npm --prefix examples install --legacy-peer-deps
 *   node examples/verify-clarke-mandate-advanced.mjs
 *
 * Optional environment overrides:
 *   CLARKE_RPC          (default: https://rpc.clarke.genlayer.com/)
 *   ROLLUP_RPC          (default: https://rpc.testnet-chain.genlayer.com/)
 *   CLARKE_REGISTRY_V3  (default: 0x1d9fde2c54d7ee167fa15b2a46078c5ed015130a)
 *   CLARKE_TENANT_ID    (default: clarke-e6-fixture-v1)
 *   CLARKE_MANDATE_ID   (default: clarke-e6-mandate-v0)
 *   CLARKE_TX_ID        (default: 0x256e89f18056b238190fc88b3bd2e36b01264da04360fa4d8ec102b649956b7d)
 */

import { abi } from 'genlayer-js';

const CLARKE_PROFILE = Object.freeze({
  network: 'GenLayer Testnet Clarke',
  chainId: 4221,
  genesisFingerprint: 'LxTQ1+yOVmV85Q/hPYFCYmepSWEKZ5NPeSeTX9D4rtY=',
  registryVersion: 'judiciary-mandate-registry-v3',
  consensus: '0xa44222e0bedab12329557499ae6e555b1c9d02ee',
  addressManager: '0xa79da7c238905fd0f10298cd579b0733ad1b1d0e',
  registryAddress: '0x1d9fde2c54d7ee167fa15b2a46078c5ed015130a',
  endpoint: 'https://rpc.clarke.genlayer.com/',
  referenceRpc: 'https://rpc.testnet-chain.genlayer.com/',
  maxLag: 12,
  sampleTenant: 'clarke-e6-fixture-v1',
  sampleMandate: 'clarke-e6-mandate-v0',
  sampleRenewalTxId: '0x256e89f18056b238190fc88b3bd2e36b01264da04360fa4d8ec102b649956b7d',
});

const HASH_RE = /^0x[0-9a-f]{64}$/i;
const ADDR_RE = /^0x[0-9a-f]{40}$/i;
const BLOCK_HEX_RE = /^0x[0-9a-f]{1,16}$/i;
const RETRYABLE_CODES = new Set([
  'UND_ERR_CONNECT_TIMEOUT',
  'ECONNRESET',
  'ETIMEDOUT',
  'UND_ERR_SOCKET',
  'EAI_AGAIN',
]);

function check(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function validateHttpsEndpoint(raw, label) {
  const url = new URL(raw);
  check(
    url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash,
    `${label} must be an HTTPS URL without credentials, query, or fragment`,
  );
  return url;
}

function hexToBytes(hex) {
  const clean = hex.replace(/^0x/i, '');
  check(clean.length > 0 && clean.length <= 524288 && /^(?:[0-9a-f]{2})+$/i.test(clean), 'Invalid hex bytes');
  return Uint8Array.from(clean.match(/../g), (b) => Number.parseInt(b, 16));
}

function parseJsonObject(raw, label) {
  check(typeof raw === 'string' && raw.length > 0 && raw.length <= 65536, `Invalid JSON string for ${label}`);
  const parsed = JSON.parse(raw);
  check(parsed && typeof parsed === 'object' && !Array.isArray(parsed), `Expected JSON object for ${label}`);
  return parsed;
}

function canonicalJson(value) {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(',')}]`;
  }
  if (value && typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function deepEqual(a, b) {
  return canonicalJson(a) === canonicalJson(b);
}

function createRpcClient(clarkeUrl, referenceUrl) {
  let nextId = 0;

  async function request(method, params = [], target = clarkeUrl) {
    const id = ++nextId;
    const maxAttempts = 3;
    let response;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        response = await fetch(target.href, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
          redirect: 'error',
          credentials: 'omit',
          signal: AbortSignal.timeout(15000),
        });
        break;
      } catch (err) {
        const code = err?.cause?.code;
        const transient = RETRYABLE_CODES.has(code) || err?.name === 'TimeoutError' || err?.name === 'AbortError';
        if (!transient || attempt === maxAttempts) {
          throw err;
        }
        await new Promise((r) => setTimeout(r, attempt * 400));
      }
    }

    check(response.ok, `${method} HTTP ${response.status}`);
    const envelope = await response.json();
    check(envelope?.jsonrpc === '2.0' && envelope.id === id, `${method} JSON-RPC id mismatch`);
    check(!Object.hasOwn(envelope, 'error') && Object.hasOwn(envelope, 'result'), `${method} RPC error: ${JSON.stringify(envelope?.error ?? 'missing result')}`);
    return envelope.result;
  }

  return { request };
}

function decodeRlpLength(bytes, offset, baseByte) {
  const lenOfLen = bytes[offset] - baseByte;
  check(offset + 1 + lenOfLen <= bytes.length, 'Truncated RLP length');
  let length = 0;
  for (let i = 0; i < lenOfLen; i++) {
    length = length * 256 + bytes[offset + 1 + i];
  }
  return { length, headerEnd: offset + 1 + lenOfLen };
}

function decodeRlpFirstItemBytes(bytes) {
  check(bytes.length > 0, 'Empty RLP payload');
  const first = bytes[0];
  let listStart;
  let listEnd;
  if (first >= 0xc0 && first <= 0xf7) {
    listStart = 1;
    listEnd = listStart + (first - 0xc0);
  } else if (first >= 0xf8) {
    const { length, headerEnd } = decodeRlpLength(bytes, 0, 0xf7);
    listStart = headerEnd;
    listEnd = listStart + length;
  } else {
    throw new Error('Expected RLP list envelope for txCallData');
  }
  check(listEnd <= bytes.length && listStart < listEnd, 'Invalid RLP list bounds');

  const tag = bytes[listStart];
  if (tag < 0x80) {
    return bytes.slice(listStart, listStart + 1);
  }
  if (tag <= 0xb7) {
    const start = listStart + 1;
    const end = start + (tag - 0x80);
    check(end <= listEnd, 'Invalid short RLP byte string bounds');
    return bytes.slice(start, end);
  }
  if (tag <= 0xbf) {
    const { length, headerEnd } = decodeRlpLength(bytes, listStart, 0xb7);
    const end = headerEnd + length;
    check(end <= listEnd, 'Invalid long RLP byte string bounds');
    return bytes.slice(headerEnd, end);
  }
  throw new Error('Expected RLP byte string for inner calldata');
}

function decodeTxCallData(rawHex) {
  check(typeof rawHex === 'string' && rawHex.length > 0, 'Missing txCallData in finalized receipt');
  const inner = decodeRlpFirstItemBytes(hexToBytes(rawHex));
  return abi.calldata.decode(inner);
}

function extractRenewPayload(decoded) {
  // genlayer-js decodes method calls as Map { '' => 'renew', 'args' => [jsonString] }.
  const get = (obj, key) => (obj instanceof Map ? obj.get(key) : obj?.[key]);
  const method = get(decoded, 'method') ?? get(decoded, '');
  const args = get(decoded, 'args');
  check(method === 'renew', `Expected renewal transaction method "renew", got "${String(method)}"`);
  check(Array.isArray(args) && args.length === 1 && typeof args[0] === 'string', 'Unexpected renew() args format');
  return parseJsonObject(args[0], 'renew txCallData payload');
}

async function verifyNetworkIdentity(request) {
  const [chainIdHex, genesisBlock] = await Promise.all([
    request('eth_chainId', []),
    request('eth_getBlockByNumber', ['0x0', false]),
  ]);

  check(typeof chainIdHex === 'string' && /^0x[0-9a-f]+$/i.test(chainIdHex), 'Invalid chain ID');
  const chainId = Number.parseInt(chainIdHex, 16);
  check(chainId === CLARKE_PROFILE.chainId, `Chain ID mismatch: expected ${CLARKE_PROFILE.chainId}, got ${chainId}`);

  const genesisHash = genesisBlock?.hash?.toLowerCase();
  check(typeof genesisHash === 'string' && HASH_RE.test(genesisHash), 'Invalid genesis block hash');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(genesisHash));
  const fingerprint = Buffer.from(digest).toString('base64');
  check(fingerprint === CLARKE_PROFILE.genesisFingerprint, 'Genesis hash fingerprint mismatch');

  return { chainId, genesisHash };
}

async function main() {
  const startedAt = Date.now();
  const clarkeUrl = validateHttpsEndpoint(process.env.CLARKE_RPC || CLARKE_PROFILE.endpoint, 'CLARKE_RPC');
  const referenceUrl = validateHttpsEndpoint(process.env.ROLLUP_RPC || CLARKE_PROFILE.referenceRpc, 'ROLLUP_RPC');
  check(
    clarkeUrl.hostname.replace(/\.$/, '') !== referenceUrl.hostname.replace(/\.$/, ''),
    'Independent rollup reference RPC required (must differ from CLARKE_RPC)',
  );

  const registryAddress = (process.env.CLARKE_REGISTRY_V3 || CLARKE_PROFILE.registryAddress).trim();
  check(ADDR_RE.test(registryAddress) && !/^0x0+$/i.test(registryAddress), 'Invalid registry address');

  const tenantId = (process.env.CLARKE_TENANT_ID || CLARKE_PROFILE.sampleTenant).trim();
  const mandateId = (process.env.CLARKE_MANDATE_ID || CLARKE_PROFILE.sampleMandate).trim();
  check(tenantId.length > 0 && tenantId.length <= 128, 'Invalid CLARKE_TENANT_ID');
  check(mandateId.length > 0 && mandateId.length <= 128, 'Invalid CLARKE_MANDATE_ID');

  const txId = (process.env.CLARKE_TX_ID || CLARKE_PROFILE.sampleRenewalTxId).trim();
  check(HASH_RE.test(txId), 'Invalid CLARKE_TX_ID');

  const { request } = createRpcClient(clarkeUrl, referenceUrl);
  const maxLagBig = BigInt(CLARKE_PROFILE.maxLag);

  // 1. Pin snapshot height from GenLayer sync state.
  const initialSync = await request('gen_syncing', []);
  const pinnedBlock = initialSync?.syncedBlock;
  check(typeof pinnedBlock === 'string' && BLOCK_HEX_RE.test(pinnedBlock), 'Invalid GenVM syncedBlock');

  async function verifyPinnedFreshness() {
    const head = await request('eth_blockNumber', [], referenceUrl);
    check(typeof head === 'string' && BLOCK_HEX_RE.test(head), 'Invalid rollup eth_blockNumber');
    const lag = BigInt(head) - BigInt(pinnedBlock);
    check(lag >= 0n && lag <= maxLagBig, `Pinned block ${pinnedBlock} outside maxLag=${CLARKE_PROFILE.maxLag} window (head ${head}, lag ${lag})`);
    return { source: referenceUrl.origin, head, lag: Number(lag), maxLag: CLARKE_PROFILE.maxLag };
  }

  async function verifyLiveNodeFreshness() {
    const [liveSync, liveHead] = await Promise.all([
      request('gen_syncing', []),
      request('eth_blockNumber', [], referenceUrl),
    ]);
    const liveBlock = liveSync?.syncedBlock;
    check(typeof liveBlock === 'string' && BLOCK_HEX_RE.test(liveBlock), 'Invalid live GenVM syncedBlock');
    check(typeof liveHead === 'string' && BLOCK_HEX_RE.test(liveHead), 'Invalid live rollup eth_blockNumber');
    check(BigInt(liveBlock) >= BigInt(pinnedBlock), 'Live GenVM node regressed behind pinned block');
    const lag = BigInt(liveHead) - BigInt(liveBlock);
    check(lag >= 0n && lag <= maxLagBig, `Live GenVM node outside maxLag=${CLARKE_PROFILE.maxLag} window (live ${liveBlock}, head ${liveHead}, lag ${lag})`);
    return { source: referenceUrl.origin, syncedBlock: liveBlock, head: liveHead, lag: Number(lag), maxLag: CLARKE_PROFILE.maxLag };
  }

  // 2. Verify pinned freshness and AddressManager identity concurrently (stateless calls).
  const [freshnessBefore, managerSlot] = await Promise.all([
    verifyPinnedFreshness(),
    request('eth_call', [{ to: CLARKE_PROFILE.consensus, data: '0x5492f302' }, pinnedBlock]),
  ]);
  const expectedManager = `0x${'0'.repeat(24)}${CLARKE_PROFILE.addressManager.slice(2)}`;
  check(
    typeof managerSlot === 'string' && managerSlot.toLowerCase() === expectedManager,
    'Clarke AddressManager mismatch',
  );

  // 3. Finalized sequential gen_call helper (Clarke rejects concurrent gen_call invocations).
  async function readFinalized(functionName, args = []) {
    const calldata = abi.calldata.encode(abi.calldata.makeCalldataObject(functionName, args));
    const result = await request('gen_call', [
      {
        from: `0x${'0'.repeat(40)}`,
        to: registryAddress,
        data: abi.transactions.serialize([calldata, false]),
        type: 'read',
        status: 'finalized',
        blockNumber: pinnedBlock,
      },
    ]);
    check(result?.status?.code === 0, `Finalized gen_call failed for ${functionName}`);
    check(
      typeof result.syncedBlock === 'string' && BLOCK_HEX_RE.test(result.syncedBlock) && BigInt(result.syncedBlock) >= BigInt(pinnedBlock),
      `GenVM behind pinned block during ${functionName}`,
    );
    return abi.calldata.decode(hexToBytes(result.data));
  }

  async function inspectContract(expectedDeploymentId) {
    const { chainId, genesisHash } = await verifyNetworkIdentity(request);
    const version = String(await readFinalized('version'));
    check(version === CLARKE_PROFILE.registryVersion, `Registry version mismatch: ${version}`);
    const dep = parseJsonObject(await readFinalized('get_deployment'), 'get_deployment');
    check(
      dep.chainId === chainId &&
        dep.chainFamily === 'genlayer' &&
        dep.contract?.toLowerCase() === registryAddress.toLowerCase() &&
        dep.instanceId?.toLowerCase() === genesisHash &&
        typeof dep.deploymentId === 'string' &&
        HASH_RE.test(dep.deploymentId) &&
        !/^0x0+$/i.test(dep.deploymentId),
      'Deployment identity mismatch',
    );
    if (expectedDeploymentId !== undefined) {
      check(dep.deploymentId === expectedDeploymentId, 'Deployment ID changed during read');
    }
    return { chainId, version, deploymentId: dep.deploymentId };
  }

  // 4. Perform sequential finalized reads of contract identity and live mandate state.
  const depBefore = await inspectContract();
  const state = String(await readFinalized('get_state', [tenantId, mandateId]));
  const mandateRaw = await readFinalized('get_mandate', [tenantId, mandateId]);
  const mandate = parseJsonObject(mandateRaw, 'get_mandate');
  check(mandate.tenant_id === tenantId && mandate.mandate_id === mandateId, 'Mandate identity mismatch');

  const runtime = parseJsonObject(await readFinalized('get_runtime', [tenantId, mandateId]), 'get_runtime');
  const outboxLengthRaw = await readFinalized('get_outbox_length', []);
  const outboxLength = Number(outboxLengthRaw);
  check(Number.isFinite(outboxLength) && outboxLength >= 0, 'Invalid outbox length');

  // Re-verify deployment identity, pinned snapshot freshness, and live node freshness.
  await inspectContract(depBefore.deploymentId);
  const [freshnessAfter, liveFreshness] = await Promise.all([
    verifyPinnedFreshness(),
    verifyLiveNodeFreshness(),
  ]);

  // 5. Independently verify consensus finality of the renewal transaction.
  const txReceipt = await request('gen_getTransactionReceipt', [{ txId }]);
  check(txReceipt && typeof txReceipt === 'object', 'Renewal transaction receipt not found');
  check(txReceipt.status === 7 && txReceipt.statusName === 'Finalized', `Transaction not finalized (status=${txReceipt.status}, statusName=${txReceipt.statusName})`);
  check(txReceipt.txExecutionResult === 1 && txReceipt.txExecutionResultName === 'FinishedWithReturn', `Transaction execution did not succeed (result=${txReceipt.txExecutionResultName})`);
  check(txReceipt.recipient?.toLowerCase() === registryAddress.toLowerCase(), 'Renewal transaction recipient mismatch');

  const round0 = Array.isArray(txReceipt.roundData) ? txReceipt.roundData[0] : null;
  const votesRevealed = Number(round0?.votesRevealed ?? 0);
  check(votesRevealed >= 1, 'No revealed validator votes in finalized receipt');
  const appealRounds = Number(txReceipt.fees?.distribution?.appealRounds ?? 0);

  const txPayload = extractRenewPayload(decodeTxCallData(txReceipt.txCallData));
  const liveVersion = Number(runtime.version ?? mandate.version ?? 0);
  const txSender = String(txReceipt.sender ?? txReceipt.txOrigin ?? '').toLowerCase();
  const mandateAdjudicator = String(mandate.adjudicator?.adjudicator_id ?? '').toLowerCase();

  // 6. Reconcile finalized renewal transaction payload with live mandate state.
  const checks = {
    recipientMatchesRegistry: txReceipt.recipient.toLowerCase() === registryAddress.toLowerCase(),
    tenantIdMatches: txPayload.tenant_id === mandate.tenant_id,
    mandateIdMatches: txPayload.mandate_id === mandate.mandate_id,
    validFromMatches: txPayload.valid_from === mandate.valid_from,
    validUntilMatches: txPayload.valid_until === mandate.valid_until,
    limitsMatch: deepEqual(txPayload.limits, mandate.limits),
    semanticReviewMatches: deepEqual(txPayload.monitoring, mandate.monitoring),
    policyProfileMatches: txPayload.policy_profile === mandate.policy_profile,
    destinationActionsMatch: deepEqual(txPayload.destination_actions, mandate.destination_actions),
    caseClassesMatch: deepEqual(txPayload.case_classes, mandate.case_classes),
    adjudicatorMatchesTxSender: txSender.length > 0 && txSender === mandateAdjudicator,
    liveVersionAtLeast3: liveVersion >= 3,
    consensusFinalized: txReceipt.status === 7 && txReceipt.statusName === 'Finalized',
  };
  const allReconciled = Object.values(checks).every(Boolean);
  check(allReconciled, `Renewal reconciliation failed: ${JSON.stringify(checks)}`);

  const nowIso = new Date().toISOString();
  const nowMs = Date.parse(nowIso);
  const fromMs = Date.parse(String(mandate.valid_from));
  const untilMs = Date.parse(String(mandate.valid_until));
  const withinWindow = Number.isFinite(fromMs) && Number.isFinite(untilMs) && nowMs >= fromMs && nowMs < untilMs;

  const report = {
    mode: 'read-only',
    checkedAtUtc: nowIso,
    elapsedMs: Date.now() - startedAt,
    network: {
      name: CLARKE_PROFILE.network,
      chainId: depBefore.chainId,
      rpc: clarkeUrl.href,
      referenceRpc: referenceUrl.origin,
      registryAddress,
      registryVersion: depBefore.version,
      deploymentId: depBefore.deploymentId,
    },
    freshness: {
      pinnedBlock,
      before: freshnessBefore,
      after: freshnessAfter,
      liveNode: liveFreshness,
    },
    mandate: {
      tenantId: mandate.tenant_id,
      mandateId: mandate.mandate_id,
      state,
      version: liveVersion,
      authorityBasis: mandate.authority_basis,
      policyProfile: mandate.policy_profile,
      caseClasses: mandate.case_classes,
      destinationActions: mandate.destination_actions,
      validFrom: mandate.valid_from,
      validUntil: mandate.valid_until,
      withinValidityWindow: withinWindow,
      limits: {
        perDecisionMax: mandate.limits?.per_decision_max,
        cumulativeMax: mandate.limits?.cumulative_max,
      },
      monitoring: {
        semanticReviewEnabled: Boolean(mandate.monitoring?.semantic_review),
        reviewPolicy: mandate.monitoring?.review_policy ?? null,
      },
      runtime: {
        seq: runtime.seq,
        events: runtime.events,
        committed: runtime.committed,
      },
      outboxLength,
    },
    renewalTransaction: {
      txId: txReceipt.id,
      status: txReceipt.status,
      statusName: txReceipt.statusName,
      executionResult: txReceipt.txExecutionResultName,
      votesRevealed,
      appealRounds,
      txExecutionHash: txReceipt.txExecutionHash,
      resultHash: txReceipt.resultHash,
    },
    reconciliation: {
      passed: allReconciled,
      checks,
    },
  };

  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(`Verification failed: ${err.message}`);
  process.exit(1);
});
