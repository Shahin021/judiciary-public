# Public Deployments and Sanitized Verification Evidence

This document lists only **public, verified testnet contract information** approved for controlled disclosure. Pending upgrades, deployer/council addresses, and local development artifacts are intentionally excluded.

## Verified Public Deployment

| Network | Role | Chain ID | Public RPC | Contract Address | Status |
| --- | --- | :---: | --- | --- | :---: |
| **GenLayer Testnet Clarke** | Mandate Registry v3 | `4221` | `https://rpc.clarke.genlayer.com/` | `0x1d9fde2c54d7ee167fa15b2a46078c5ed015130a` | **Verified (read-only)** |

## Sanitized Mandate Snapshot Summary

From the live read-only check performed via the public beta interface (`https://judiciary.dev`):

| Field | Value |
| --- | --- |
| Tenant ID | `clarke-e6-fixture-v1` |
| Mandate ID | `clarke-e6-mandate-v0` |
| Status | `ACTIVE` |
| Mandate Version | `2` |
| Outbox Entries | `5` |
| Decisions Recorded | `5` |
| Audit Trail Entries | `12` |
| Pinned Block | `0x117a74` (lag `10 / 12`) |
| Live Freshness Check Block | `0x117a7e` (lag `0 / 12`) |
| Verification Result | `Finalized` (dual-freshness check passed) |

Machine-readable sanitized copy: [evidence/clarke-v3-read-only-summary.json](../evidence/clarke-v3-read-only-summary.json).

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
