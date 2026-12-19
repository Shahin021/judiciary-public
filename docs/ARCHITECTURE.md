# High-Level Architecture

Judiciary is organized around four distinct responsibilities with explicit trust boundaries. Evaluating an adjudicator never grants execution authority; authority flows solely from an issuer-signed Mandate, and every execution is checked independently.

## 1. Core Assurance Loop

```mermaid
flowchart TB
    subgraph Eval["Evaluation Layer"]
        EV["Pre-registered Benchmarks & Evidence"]
    end

    subgraph Gov["Authority & Registry Layer (GenLayer)"]
        MR["Mandate Registry v3<br/>(Testnet Clarke, Chain 4221)"]
        AU["Audit Trail & Outbox Records"]
    end

    subgraph Ver["Verification Layer"]
        RC["Receipt & Finality Check"]
        DT["Destination Enforcement"]
    end

    subgraph Mon["Monitoring Layer"]
        DR["Drift Detection & Review Triggers"]
    end

    EV -->|"Evidence (never authority)"| MR
    MR --> AU
    MR -->|"Active Mandate status & scope"| RC
    RC --> DT
    DT -->|"Outcome history"| DR
    DR -->|"Review / suspend within policy"| MR
```

## 2. Public Read-Only Beta Architecture (`judiciary.dev`)

The public beta web application at [https://judiciary.dev](https://judiciary.dev) is a static client-side bundle hosted on Cloudflare Workers (free plan). On public origins it operates strictly in **read-only GenLayer Testnet Clarke mode**:

```mermaid
flowchart LR
    U["Browser Visitor<br/>(judiciary.dev)"] -->|"HTTPS (static assets + strict CSP)"| CF["Cloudflare Edge<br/>(judiciary-beta)"]
    U -->|"On-demand read-only RPC<br/>(no wallet, no polling)"| CL["GenLayer Testnet Clarke<br/>https://rpc.clarke.genlayer.com/"]
    CL -->|"Finalized state snapshot<br/>(maxLag = 12)"| REG["Mandate Registry v3<br/>0x1d9f...130a"]
```

## 3. Public vs. Private Trust Boundaries

| Boundary | Public Beta Exposure | Enforcement Principle |
| --- | --- | --- |
| Browser UI (`judiciary.dev`) | Static UI, architecture views, read-only Clarke snapshot | Strict CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, no source maps |
| Clarke RPC reads | On-demand finalized reads only (`maxLag = 12`) | Rejects stale snapshots; no wallet connection or signing required |
| Local engine mode | Not probed automatically on public origins | Only checked if a visitor explicitly switches to Direct Mode on their own machine |
| Core contracts & governance | Private | Proprietary source code, signing scripts, and operational keys are kept offline |

## 4. Key Design Principles

- **Separation of concerns:** Evaluation produces evidence; only an authorized issuer can grant or revoke a Mandate.
- **Fail-closed freshness:** Read-only verification checks finalized block lag against a bounded window (`maxLag = 12`) rather than accepting stale state.
- **No hidden assumptions:** Publicly verifiable testnet state is clearly separated from pending deployments and local-only development modes.
