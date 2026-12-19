# Public Development Roadmap

This roadmap reflects public milestones only. Internal timelines, confidential research tracks, and unpublished infrastructure details are kept private.

## Completed (Publicly Verifiable)

- **Core Architecture & Mandate v0 Specification:** Defined separation between Evaluation, Mandate authority, Receipt Verification, and Monitoring.
- **GenLayer Testnet Clarke (`Registry v3`) Verification:** Live read-only finalized snapshot checks (`0x1d9fde2c54d7ee167fa15b2a46078c5ed015130a`, Chain ID `4221`) with bounded freshness enforcement (`maxLag = 12`).
- **Public Beta Web Interface ([judiciary.dev](https://judiciary.dev)):** Deployed on Cloudflare with strict security headers, Light-mode default, and read-only Clarke default with zero automatic `localhost` probing.
- **Controlled-Disclosure Package:** Public documentation, sanitized verification evidence, and standalone read-only integration example prepared for grant review.

## In Progress / Next Milestones

1. **GenLayer Testnet Bradbury Verification:** Complete separate read-only and lifecycle verification once testnet availability permits.
2. **Next-Generation Registry Publication (`EvaluationRegistryV2` / `MandateRegistry v4`):** Expose verified contract metadata and sanitized evidence on `judiciary.dev` only after governance and acceptance checks complete.
3. **Developer Read-Only Integration Guides:** Expand public read-only examples and JSON-RPC documentation for ecosystem teams evaluating Mandate status.
4. **Pilot Use-Case Demonstrations:** Publish sanitized walkthroughs showing bounded mandate verification in representative dispute and agent-oversight workflows.

## Longer-Term Direction

- Cross-chain receipt verification guides across additional EVM and non-EVM environments.
- Expanded monitoring and drift-review dashboards for public read-only inspection.
- Community-facing transparency reports summarizing verified milestones without compromising proprietary components.
