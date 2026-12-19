/**
 * Minimal read-only GenLayer Testnet Clarke connectivity example for Judiciary.
 *
 * Uses standard Node.js 18+ fetch and public JSON-RPC only:
 * - No wallet, private key, or write transactions
 * - No proprietary SDK internals
 * - No localhost probing
 *
 * Usage:
 *   node examples/read-clarke-mandate.mjs
 */

const CLARKE_RPC = process.env.CLARKE_RPC || 'https://rpc.clarke.genlayer.com/';
const CLARKE_REGISTRY_V3 = '0x1d9fde2c54d7ee167fa15b2a46078c5ed015130a';
const EXPECTED_CHAIN_ID = 4221;

async function rpcCall(method, params = []) {
  const res = await fetch(CLARKE_RPC, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    throw new Error(`RPC HTTP ${res.status} on ${method}`);
  }
  const payload = await res.json();
  if (payload.error) {
    throw new Error(`RPC error on ${method}: ${payload.error.message || JSON.stringify(payload.error)}`);
  }
  return payload.result;
}

async function main() {
  const [chainIdHex, blockHex, code] = await Promise.all([
    rpcCall('eth_chainId'),
    rpcCall('eth_blockNumber'),
    rpcCall('eth_getCode', [CLARKE_REGISTRY_V3, 'latest']),
  ]);

  const chainId = Number.parseInt(chainIdHex, 16);
  const blockNumber = Number.parseInt(blockHex, 16);
  const hasContractCode = typeof code === 'string' && code.length > 2;

  const summary = {
    rpc: CLARKE_RPC,
    chainId,
    expectedChainId: EXPECTED_CHAIN_ID,
    chainIdMatches: chainId === EXPECTED_CHAIN_ID,
    latestBlockHex: blockHex,
    latestBlockNumber: blockNumber,
    registryAddress: CLARKE_REGISTRY_V3,
    contractDeployed: hasContractCode,
    mode: 'read-only',
  };

  console.log(JSON.stringify(summary, null, 2));

  if (!summary.chainIdMatches || !summary.contractDeployed) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(`Check failed: ${err.message}`);
  process.exit(1);
});
