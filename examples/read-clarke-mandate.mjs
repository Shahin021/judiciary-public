// Node 18+. One read-only inspection. No dependencies, wallet or local files.
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';

const clarke = 'https://rpc.clarke.genlayer.com/';
const rollup = 'https://rpc.testnet-chain.genlayer.com/';
const registry = '0x1d9fde2c54d7ee167fa15b2a46078c5ed015130a';
const consensusData = '0x16ef1e1ef400a7fe0e572445974b95da17370de9';
const renewal = '0x256e89f18056b238190fc88b3bd2e36b01264da04360fa4d8ec102b649956b7d';
const tenant = 'clarke-e6-fixture-v1';
const mandate = 'clarke-e6-mandate-v0';
let id = 0;

async function rpc(url, method, params = []) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const req = { jsonrpc: '2.0', id: ++id, method, params };
    const res = await fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req), signal: AbortSignal.timeout(20000), redirect: 'error'
    });
    const body = res.ok ? await res.json() : null;
    if ((res.status === 429 || body?.error?.code === -32005) && attempt < 2) {
      await sleep(1200 * (attempt + 1));
      continue;
    }
    assert(res.ok, method + ' HTTP ' + res.status);
    assert(body?.jsonrpc === '2.0' && body.id === req.id, method + ' response mismatch');
    if (body.error) throw Error(method + ': ' + body.error.message);
    assert(body.result != null, method + ' missing result');
    return body.result;
  }
}

// Minimal GenVM calldata for this fixture's ASCII method and string arguments.
// Map keys are "" (method) and, when needed, "args". RLP wraps [bytes, false].
function callData(name, args) {
  function tag(n) {
    return n < 128 ? [n] : [(n & 127) | 128, ...tag(Math.floor(n / 128))];
  }
  const str = s => [...tag(s.length * 8 + 4), ...Buffer.from(s)];
  const data = args.length
    ? [22, 0, ...str(name), 4, ...Buffer.from('args'), ...tag(args.length * 8 + 5), ...args.flatMap(str)]
    : [14, 0, ...str(name)];
  function wrap(base, bytes) {
    assert(bytes.length < 256);
    return [...(bytes.length < 56 ? [base + bytes.length] : [base + 56, bytes.length]), ...bytes];
  }
  return '0x' + Buffer.from(wrap(192, [...wrap(128, data), 0])).toString('hex');
}

// Accept only a single GenVM string or unsigned integer with no trailing data.
function decode(data) {
  assert(typeof data === 'string' && data.length <= 131100 && /^(?:0x)?(?:[a-f0-9]{2})+$/i.test(data));
  const bytes = Buffer.from(data.replace(/^0x/i, ''), 'hex');
  let n = 0, i = 0;
  do {
    assert(i < bytes.length && i < 7, 'Invalid GenVM header');
    n += (bytes[i] & 127) * 128 ** i;
  } while (bytes[i++] & 128);
  const size = Math.floor(n / 8);
  if (n % 8 === 1 && i === bytes.length) return size;
  assert(n % 8 === 4 && size === bytes.length - i, 'Unexpected GenVM result');
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(i));
}

function height(h) {
  assert(/^0x[0-9a-f]{1,16}$/i.test(h), 'Invalid block height');
  return BigInt(h);
}
function lag(head, block) {
  const delta = Number(height(head) - height(block));
  assert(delta >= 0 && delta <= 12, 'RPC snapshot outside 12-block freshness window. Retry later.');
  return delta;
}

async function main() {
  const [chain, refChain, sync] = await Promise.all([
    rpc(clarke, 'eth_chainId'), rpc(rollup, 'eth_chainId'), rpc(clarke, 'gen_syncing')
  ]);
  assert(height(chain) === 4221n && height(refChain) === 4221n, 'Wrong network');
  const pin = sync.syncedBlock;
  height(pin);
  async function read(name, args = [tenant, mandate]) {
    const result = await rpc(clarke, 'gen_call', [{
      from: '0x' + '0'.repeat(40), to: registry, type: 'read',
      data: callData(name, args), status: 'finalized', blockNumber: pin
    }]);
    assert(result.status?.code === 0 && height(result.syncedBlock) >= height(pin), name + ' failed');
    return decode(result.data);
  }
  async function checkRenewal() {
    const block = await rpc(rollup, 'eth_getBlockByNumber', [pin, false]);
    assert(height(block.number) === height(pin));
    // Clarke ConsensusData.getTransactionLifecycle(bytes32,uint256).
    // First three static ABI words: stored status, tx ID, resolution.storedStatus.
    const data = '0xf6a4465c' + renewal.slice(2) + height(block.timestamp).toString(16).padStart(64, '0');
    const raw = await rpc(rollup, 'eth_call', [{ to: consensusData, data }, pin]);
    assert(/^0x[0-9a-f]{2944}$/i.test(raw), 'Unexpected lifecycle ABI');
    const words = raw.slice(2).toLowerCase().match(/.{64}/g);
    assert('0x' + words[1] === renewal && BigInt('0x' + words[0]) === 7n &&
      BigInt('0x' + words[2]) === 7n, 'Renewal has not finalized');
    return { txId: renewal, storedStatus: 7 };
  }
  const [renewalCheck, m, runtime] = await Promise.all([
    checkRenewal(), read('get_mandate').then(JSON.parse), read('get_runtime').then(JSON.parse)
  ]);
  for (const record of [m, runtime]) {
    assert(record?.tenant_id === tenant && record.mandate_id === mandate, 'Wrong mandate');
  }
  assert(Number.isSafeInteger(m.version) && m.version === runtime.version && m.version >= 3, 'Unexpected version');
  assert(typeof runtime.state === 'string' && runtime.state.length > 0);
  assert(Date.parse(m.valid_from) < Date.parse(m.valid_until), 'Invalid dates');
  assert(typeof m.monitoring?.semantic_review === 'boolean');
  for (const key of ['per_decision_max', 'cumulative_max']) {
    assert(Number.isSafeInteger(m.limits?.[key]) && m.limits[key] >= 0, 'Invalid fixture limit');
  }
  const outbox = await read('get_outbox_length', []);
  assert(Number.isSafeInteger(outbox) && outbox >= 0);
  const live = (await rpc(clarke, 'gen_syncing')).syncedBlock;
  const head = await rpc(rollup, 'eth_blockNumber');
  assert(height(live) >= height(pin), 'Clarke node moved backwards');
  const freshness = { pin, live, head, pinnedLag: lag(head, pin), liveLag: lag(head, live) };
  console.log(JSON.stringify({
    checkedAt: new Date().toISOString(), chainId: Number(chain), registry, renewalCheck,
    freshness, requestedState: 'finalized', tenant, mandate, state: runtime.state,
    version: m.version, validFrom: m.valid_from, validUntil: m.valid_until,
    limits: m.limits, semanticReview: m.monitoring.semantic_review, outbox
  }, null, 2));
}
main().catch(error => {
  console.error('Verification failed:', error.message);
  process.exitCode = 1;
});
