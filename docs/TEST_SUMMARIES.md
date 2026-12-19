# Selected Non-Sensitive Test Summaries

This page summarizes key public verification results without publishing full internal test suites, mutation logs, or proprietary oracle harnesses.

## 1. Public Web Beta (`judiciary.dev`)

| Check | Result | Scope |
| --- | :---: | --- |
| TypeScript & production build | Passed | Static frontend bundle (`sourcemap: false`, 40 files) |
| Confidentiality gate (`check-confidentiality.mjs`) | Passed | 40 files scanned against 47 rules, **0 findings** |
| Theme default behavior | Passed | Light mode default on clean sessions (`data-theme="light"`), zero `prefers-color-scheme` CSS rules, manual toggle persisted in `localStorage` |
| Public default runtime mode | Passed | Defaults to read-only GenLayer Testnet Clarke (`Chain 4221`), no automatic `localhost` probing, no global local-engine warning banner |
| Edge security headers & SPA routing | Passed | HTTP `200`, HSTS, strict CSP, `DENY`, `nosniff`, `no-referrer`, `Permissions-Policy`, SPA fallback verified |

## 2. GenLayer Testnet Clarke Read-Only Integration

| Check | Result | Notes |
| --- | :---: | --- |
| Finalized mandate read (`clarke-e6-mandate-v0`) | Passed (`Finalized`) | Returns `ACTIVE`, Version `2`, `5` decisions, `5` outbox entries, `12` audit entries |
| Dual-freshness lag enforcement (`maxLag = 12`) | Passed | Pinned block `0x117a74` (`lag 10/12`), live check `0x117a7e` (`lag 0/12`) |
| No write / signing path in public UI | Passed | Read-only calls only; no wallet connection or private keys |

## 3. Private Engineering Suites (Summary Only)

Core reference models, smart contract checks, cross-language test vectors, and mutation review suites are maintained and executed privately prior to each milestone release. Detailed test source code and internal security audit logs are excluded from this repository under the project's controlled-disclosure policy.
