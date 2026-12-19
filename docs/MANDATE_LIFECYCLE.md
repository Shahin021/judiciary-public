# Mandate v0 Lifecycle (Public Overview)

A **Mandate v0** is the bounded authorization record through which an issuer grants an adjudicator permission to act on defined case classes, policies, and destination actions.

Evaluation results inform the issuer, but **evaluation alone never grants authority**.

## Lifecycle States

```mermaid
stateDiagram-v2
    [*] --> Draft: Issuer defines scope & limits
    Draft --> Active: Issuer activates Mandate
    Active --> Suspended: Policy-authorized review or drift trigger
    Suspended --> Active: Issue cleared & authorized to resume
    Active --> Revoked: Issuer revokes Mandate
    Suspended --> Revoked: Issuer revokes Mandate
    Active --> Expired: Validity window ends
    Revoked --> [*]
    Expired --> [*]
```

## State Summary

| State | Meaning | Execution Allowed? |
| --- | --- | :---: |
| **Draft** | Scope, case classes, policies, limits, and validity window are declared but not yet authorized. | No |
| **Active** | Authorized by the issuer and within its validity window. Decisions are checked against scope and limits. | Yes (within scope) |
| **Suspended** | Temporarily halted due to an issuer action or a monitoring-triggered review permitted by issuer policy. | No |
| **Revoked** | Permanently terminated by the issuer. Cannot return to Active. | No |
| **Expired** | Validity window has ended. Decisions after expiration cannot rely on this Mandate. | No |

## Verification Guarantees (High-Level)

1. **Identity and scope:** A Decision Receipt must reference the intended tenant, Mandate identifier, policy version, and case class.
2. **Decision-time and execution-time status:** Verification distinguishes whether the Mandate was valid when the decision was made and whether it remains valid when enforcement occurs.
3. **Finality and freshness:** Public read-only checks confirm finalized block state within a bounded lag window (`maxLag = 12`).
4. **Auditability:** State changes, recorded decisions, and outbox entries are preserved as append-only history on the registry.

*Note:* Internal state-machine algorithms, recovery procedures, and proprietary invariant implementations are intentionally omitted from this public document.
