# Judiciary

**GenLayer-native decision assurance infrastructure for verifiable evaluations, policy mandates, independent audits, and cross-chain execution.**

Live public beta (read-only GenLayer Testnet Clarke): **[https://judiciary.dev](https://judiciary.dev)**

> **Disclosure Notice:** This repository provides public documentation, high-level architecture, sanitized testnet verification evidence, and a minimal read-only integration example for the GenLayer grant application. Proprietary core source code, internal algorithms, detailed security policies, unpublished SDK internals, full test suites, and operational infrastructure remain private. No open-source software license is granted; see [NOTICE.md](NOTICE.md).

## What Judiciary Does

Autonomous agents and AI-assisted systems increasingly produce decisions that trigger real-world or on-chain actions. Judiciary separates **evaluating an adjudicator**, **granting authority**, **verifying each decision**, and **monitoring over time**:

```mermaid
flowchart LR
    E["1. Evaluate<br/>(Reproducible benchmarks)"] -->|Evidence only| M["2. Mandate v0<br/>(Issuer grants bounded authority)"]
    M -->|Scoped policy & limits| V["3. Verify<br/>(Receipt, finality & replay checks)"]
    V -->|Execution history| N["4. Monitor<br/>(Drift detection & review)"]
    N -->|Review / suspend / re-test| E
```

- **Evaluate:** Assess an adjudicator (AI model, GenLayer contract, human panel, or external court) using reproducible, pre-registered methods. Evaluation alone never grants authority.
- **Mandate v0:** An authorized issuer binds an adjudicator to explicit case classes, policies, destination actions, limits, and validity windows.
- **Verify:** Each Decision Receipt is checked against Mandate status at decision time and execution time, finality requirements, scope, and replay protection.
- **Monitor:** Ongoing checks detect drift or regressions and can trigger review or suspension strictly within issuer-authorized policy.

## Live Public Beta Status

| Component | Status | Notes |
| --- | --- | --- |
| Public web interface ([judiciary.dev](https://judiciary.dev)) | Live (public beta) | Static frontend, Light theme default, read-only Clarke mode by default |
| GenLayer Testnet Clarke (`Registry v3`, Chain ID `4221`) | Live (read-only verified) | Contract `0x1d9fde2c54d7ee167fa15b2a46078c5ed015130a` |
| GenLayer Testnet Bradbury (`Registry v3`) | Pending | Separate verification open |
| `EvaluationRegistryV2` & `MandateRegistry v4` | Pending | Not yet exposed publicly |
| Proprietary core engine & signing tooling | Private | Not published in this repository |

## Repository Contents

| Path | Description |
| --- | --- |
| [README.md](README.md) | Project overview, live status, and navigation |
| [NOTICE.md](NOTICE.md) | Ownership, copyright, and licensing notice (no open-source license granted) |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | High-level system architecture and trust boundaries |
| [docs/MANDATE_LIFECYCLE.md](docs/MANDATE_LIFECYCLE.md) | Public description of the Mandate v0 lifecycle |
| [docs/DEPLOYMENTS_AND_VERIFICATION.md](docs/DEPLOYMENTS_AND_VERIFICATION.md) | Public contract addresses and sanitized verification summary |
| [docs/TEST_SUMMARIES.md](docs/TEST_SUMMARIES.md) | Selected non-sensitive verification and test summaries |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Public development roadmap |
| [evidence/clarke-v3-read-only-summary.json](evidence/clarke-v3-read-only-summary.json) | Sanitized read-only Clarke v3 snapshot metadata |
| [examples/read-clarke-mandate.mjs](examples/read-clarke-mandate.mjs) | Standalone finalized Clarke mandate reader and renewal check |

## Quick Read-Only Example

With Node.js 18+ installed (no wallet, API key, or private SDK required):

```bash
node examples/read-clarke-mandate.mjs
```

The script reads `get_mandate`, `get_runtime` and `get_outbox_length` through Clarke's `gen_call` at one pinned block with `status: "finalized"`. It checks the tenant, mandate ID and version across both records, then reports the state, dates, spending limits and semantic review setting. It also checks the December 19 renewal's stored consensus status on the rollup. No installation or transaction is needed.

[Compare the recorded output](evidence/clarke-v3-read-only-summary.json) with a fresh run or open [Integrations](https://judiciary.dev/#/app/integrations) and click **Read verified mandate**. Block heights and later state may differ. [Verification details](docs/DEPLOYMENTS_AND_VERIFICATION.md)

## Ownership & Licensing

Copyright (c) Judiciary project owner. All rights reserved. See [NOTICE.md](NOTICE.md) for full details.
