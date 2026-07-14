# ADR-001: Cell-Based Architecture for Global Scale

**Date**: 2026-07-15
**Status**: Accepted
**Authors**: CTO / Principal Architect

## Context

Kairox aims to serve millions of tenants globally, running AI agents that may have strict data residency requirements (GDPR in EU, data sovereignty laws in various jurisdictions). We need an architecture that:

1. **Scales horizontally** without redesigning core systems
2. **Isolates blast radius** — a bug or overload in one region cannot cascade globally
3. **Supports data residency** — tenant data stays within a specific geographic region
4. **Enables independent deployment** — we can roll out changes progressively
5. **Handles multi-region latency** — agents should run close to their users

Traditional monolithic or even microservice architectures with a shared global database fail at this scale because:

- A single database becomes a bottleneck
- A bad deployment affects all customers simultaneously
- Cross-region replication adds latency and consistency challenges
- Compliance requires data to stay in specific regions

## Decision

We adopt a **cell-based architecture** where each cell is a self-contained, independently deployable unit that serves a subset of tenants within a specific region.

```
                        ┌──────────────────┐
                        │   Global Control  │
                        │      Plane        │
                        │                   │
                        │  • Cell Registry  │
                        │  • Tenant → Cell  │
                        │    Mapping        │
                        │  • Global Config  │
                        │  • DNS Routing    │
                        └────────┬─────────┘
                                 │
              ┌──────────────────┼──────────────────┐
              │                  │                   │
     ┌────────▼────────┐ ┌──────▼────────┐ ┌───────▼───────┐
     │   Cell: US-E     │ │  Cell: EU-W   │ │  Cell: AP-SE  │
     │   ~10K tenants   │ │  ~10K tenants │ │  ~10K tenants │
     │                  │ │               │ │               │
     │  All services    │ │ All services  │ │ All services  │
     │  All databases   │ │ All databases │ │ All databases │
     │  Full data plane │ │ Full data     │ │ Full data     │
     │                  │ │   plane       │ │   plane       │
     └─────────────────┘ └───────────────┘ └───────────────┘
```

### Cell Properties

| Property | Value |
|----------|-------|
| Size | ~10,000 tenants per cell |
| Independence | Fully self-contained (own DBs, caches, event buses) |
| Deployment | Independently deployable |
| Routing | Global control plane maps tenant → cell |
| Data | No cross-cell data sharing (except global config) |
| Scaling | New cell = new region or capacity |

### Global Control Plane

The control plane is minimal and highly available:

- **Cell Registry**: Which cells exist, their health, capacity
- **Tenant Router**: Maps `tenant_id` → `cell_id` (cached at edge)
- **Global Config**: Feature flags, rate limits, plan definitions
- **DNS**: Routes API requests to the correct cell's load balancer

The control plane does NOT handle any data-plane traffic. If it goes down, cells continue operating with cached routing tables.

### Cell Assignment

New tenants are assigned to cells based on:

1. **Geographic proximity** (regulatory requirements)
2. **Cell capacity** (load balancing across cells)
3. **Customer tier** (enterprise customers may get dedicated cells)

Tenants can be migrated between cells (offline migration with DNS cutover).

## Alternatives Considered

### 1. Single-Region with Read Replicas
- **Pros**: Simpler, faster to build
- **Cons**: Single point of failure, no blast radius isolation, data residency issues
- **Verdict**: Doesn't meet scale or compliance requirements

### 2. Multi-Region Active-Active with Shared Database
- **Pros**: Simpler topology
- **Cons**: Cross-region write replication is extremely complex. CockroachDB/Spanner can do it but adds latency and operational burden.
- **Verdict**: Too much consistency overhead for our workload

### 3. Sharded Single Deployment
- **Pros**: Shard by tenant_id within one deployment
- **Cons**: No blast radius isolation, deployment affects everyone, harder to achieve data residency
- **Verdict**: Missing key isolation benefits

## Consequences

### Positive
- **Blast radius isolation**: A bug in one cell affects at most ~10K tenants, not millions
- **Data residency**: EU tenants' data stays in EU cells
- **Independent deployment**: Roll out changes cell-by-cell with canary testing
- **Horizontal scale**: Need more capacity? Spin up a new cell
- **Compliance**: SOC 2 and HIPAA audits can scope to individual cells

### Negative
- **Complexity**: Need a control plane, cell provisioning automation, tenant routing
- **Cross-cell queries**: Aggregating analytics across all tenants requires a separate pipeline
- **Cell migration**: Moving a tenant between cells is a complex operation
- **Development overhead**: Every service must be cell-aware

### Mitigations
- **Cell provisioning**: Fully automated via Pulumi — new cell in < 1 hour
- **Cross-cell analytics**: Async event pipeline to a global ClickHouse cluster
- **Cell migration**: Build a migration tool that handles DNS cutover + data copy
- **Cell-awareness**: Handled in the API gateway layer — services themselves don't need to know

## References

- [Stripe's cell architecture](https://stripe.com/blog/engineering)
- [AWS cell-based architecture whitepaper](https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/reducing-scope-of-impact-with-cell-based-architecture.html)
- [Slack's cell architecture](https://slack.engineering/slacks-migration-to-a-cellular-architecture/)
