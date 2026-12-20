# Public Deployments and Sanitized Verification Evidence

This document lists only **public, verified testnet contract information** approved for controlled disclosure. Pending upgrades, deployer/council addresses, and local development artifacts are intentionally excluded.

## Verified Public Deployment

| Network | Role | Chain ID | Public RPC | Contract Address | Status |
| --- | --- | :---: | --- | --- | :---: |
| **GenLayer Testnet Clarke** | Mandate Registry v3 | `4221` | `https://rpc.clarke.genlayer.com/` | `0x1d9fde2c54d7ee167fa15b2a46078c5ed015130a` | **Verified (read-only)** |

## Reproduce the finalized mandate read

Run `node examples/read-clarke-mandate.mjs` with Node.js 18+ from the repository root. No package installation, wallet or API key is required.

1. The reader checks chain ID 4221 at both RPCs and pins the Clarke synced block.
2. It requests finalized state from Registry v3 via `gen_call` for `get_mandate`, `get_runtime` and `get_outbox_length`. The first two calls use tenant `clarke-e6-fixture-v1` and mandate `clarke-e6-mandate-v0`. The outbox count is registry-wide.
3. At the same block, it independently checks the December 19 renewal on https://rpc.testnet-chain.genlayer.com via Clarke ConsensusData's `getTransactionLifecycle`. It requires stored status 7 (Finalized) for the transaction ID in the output.
4. Both the pinned and live Clarke heights must be within 12 blocks of the rollup head. These checks measure freshness. The state read relies on the RPC honoring finalized semantics. The renewal check covers that specific transaction, not subsequent changes.

The [December 20 snapshot](../evidence/clarke-v3-read-only-summary.json) shows ACTIVE, version 3, valid until 2027-03-25T18:52:41Z, limits of 1,000 per decision and 5,000 cumulative, semantic review enabled and six outbox entries. Check the validity window separately from the stored state. Earlier demo recordings show version 2 before renewal.

The script exits nonzero on RPC errors, stale data, a mismatched identity or version, or an unconfirmed renewal. If a public endpoint is unavailable or rate-limited, retry later. The script never substitutes the saved snapshot for live results.

## Pending / Not Yet Publicly Exposed

| Component | Status | Public Exposure |
| --- | --- | --- |
| GenLayer Testnet Bradbury (`Registry v3`) | Open verification | Optional manual HTTPS RPC input only; not claimed complete |
| `EvaluationRegistryV2` & `MandateRegistry v4` | Pending | Excluded until governance/verification completes |
| Public write / signing interfaces | Excluded | Read-only beta only |

## Live Web Deployment

- **Production URL:** [https://judiciary.dev](https://judiciary.dev)
- **Canonical redirect:** `https://www.judiciary.dev` returns `301` to `https://judiciary.dev`
- **Transport & headers:** HTTPS with HSTS (`max-age=31536000; includeSubDomains; preload`), strict Content Security Policy, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and `Permissions-Policy`.
- **Privacy / indexing:** Public beta keeps `noindex` meta tag enabled.
