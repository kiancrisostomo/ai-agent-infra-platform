# Architecture Overview

This document provides a comprehensive technical overview of the Kairox platform architecture.

## System Overview

Kairox is an infrastructure platform for production AI agents. It provides runtime execution, memory management, tool integration, multi-agent orchestration, and full observability.

```
┌──────────────────────────────────────────────────────────────────────┐
│                          CLIENTS                                      │
│  TypeScript SDK  │  Python SDK  │  Go SDK  │  CLI  │  Console UI     │
└────────────────────────────┬─────────────────────────────────────────┘
                             │ HTTPS / WSS / SSE
                             ▼
┌──────────────────────────────────────────────────────────────────────┐
│                        API GATEWAY                                    │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌───────────┐ │
│  │  Auth &   │ │  Rate    │ │  Request │ │  Service │ │ Request   │ │
│  │  Tenant   │ │  Limiter │ │  Valid-  │ │  Router  │ │ Logging   │ │
│  │  Resolver │ │          │ │  ation   │ │          │ │           │ │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘ └───────────┘ │
└────────────────────────────┬─────────────────────────────────────────┘
                             │ gRPC (internal)
          ┌──────────────────┼──────────────────────────┐
          │                  │                          │
          ▼                  ▼                          ▼
┌─────────────────┐ ┌───────────────┐ ┌─────────────────────────────┐
│  Agent Runtime   │ │ Memory Service│ │    Other Services            │
│  Service         │ │               │ │                             │
│                  │ │ • CRUD        │ │ • Tool Service              │
│ • Execution      │ │ • Vector      │ │ • Orchestration Service     │
│   Engine         │ │   Search      │ │ • Auth Service              │
│ • Model Router   │ │ • Consoli-    │ │ • Billing Service           │
│ • Guardrails     │ │   dation      │ │ • Observability Service     │
│ • Sandbox        │ │               │ │ • Notification Service      │
│ • Checkpointing  │ │               │ │                             │
└────────┬─────────┘ └───────┬───────┘ └──────────────┬──────────────┘
         │                   │                         │
         └───────────────────┼─────────────────────────┘
                             │
                    ┌────────▼─────────┐
                    │    EVENT BUS      │
                    │  (Kafka/Redpanda) │
                    └────────┬─────────┘
                             │
     ┌───────────┬───────────┼───────────┬───────────────┐
     ▼           ▼           ▼           ▼               ▼
┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌───────────┐
│Postgres │ │Dragonfly│ │ Qdrant  │ │Click-   │ │    S3     │
│ + Citus │ │   DB    │ │         │ │ House   │ │           │
│         │ │         │ │ Vector  │ │         │ │  Object   │
│  OLTP   │ │  Cache  │ │ Search  │ │Analytics│ │  Storage  │
│  + RLS  │ │  + WM   │ │         │ │ + Events│ │           │
└─────────┘ └─────────┘ └─────────┘ └─────────┘ └───────────┘
```

---

## Service Descriptions

### API Gateway
The edge service that handles all external traffic. Responsibilities:
- **Authentication**: Validates API keys (hash lookup) and JWTs
- **Tenant resolution**: Maps API key → tenant_id, attaches to request context
- **Rate limiting**: Token-bucket per API key with plan-based limits
- **Request validation**: JSON Schema validation on all request bodies
- **Routing**: Dispatches to internal services via gRPC
- **Streaming**: SSE proxy for real-time session events

The gateway is stateless and horizontally scalable behind a load balancer.

### Agent Runtime Service
The core execution engine. Manages the full lifecycle of an agent session:
- **Execution engine**: Implements ReAct (Reasoning + Acting) loop
- **Model router**: Provider-agnostic LLM abstraction with failover
- **Guardrail engine**: Input/output validation, cost limits, loop detection
- **Context window manager**: Token counting, windowing, summarization
- **Sandbox runtime**: Isolated code execution via gVisor
- **Checkpoint manager**: Persists state via Temporal for crash recovery

Each session is a Temporal Workflow. Tool calls and LLM calls are Temporal Activities with automatic retry policies.

### Memory Service
Manages the four-tier agent memory system:

| Tier | Store | Latency | Purpose |
|------|-------|---------|---------|
| Working | DragonflyDB | <1ms | Current session state |
| Episodic | PostgreSQL | <10ms | Historical interactions |
| Semantic | Qdrant | <50ms | Knowledge base, documents |
| Procedural | PostgreSQL | <100ms | Learned behaviors |

Includes a **consolidation engine** that promotes memories between tiers (working→episodic on session end, episodic→semantic asynchronously via LLM summarization).

### Tool Service
Registry and execution environment for agent tools:
- **Tool registry**: Schema-validated tool definitions (OpenAPI-compatible)
- **Execution**: HTTP tools, SDK-embedded tools, MCP protocol servers
- **Sandboxing**: Isolated execution for untrusted tool code
- **Marketplace**: Public catalog of verified third-party tools

### Orchestration Service
Multi-agent workflow engine built on Temporal:
- **Workflow patterns**: Sequential, parallel fan-out/fan-in, conditional routing, human-in-the-loop
- **Agent communication**: Point-to-point messaging, pub/sub channels, shared blackboard
- **YAML definitions**: Declarative workflow configuration

### Auth Service
Handles authentication and authorization:
- **API keys**: Hash-based validation, scoped permissions, rotation
- **OAuth 2.0**: PKCE flow for third-party applications
- **SSO/OIDC**: Enterprise identity provider integration
- **RBAC + ABAC**: Role-based and attribute-based access control

### Billing Service
Usage metering and payment processing:
- **Metering**: Token usage, session counts, storage — per agent/project/tenant
- **Stripe integration**: Subscription management, invoicing
- **Plan enforcement**: Rate limits and feature gating based on plan tier

### Observability Service
Full visibility into agent execution:
- **Tracing**: OpenTelemetry-based distributed traces
- **Metrics**: Prometheus-compatible metrics (latency, throughput, errors)
- **Logging**: Structured JSON logs with correlation IDs
- **Alerting**: Real-time alerts for cost overruns, error spikes, stuck agents

### Notification Service
External notification delivery:
- **Webhooks**: HMAC-signed event delivery with retry
- **Integrations**: Slack, email, PagerDuty

---

## Data Flow: Agent Session

This is the end-to-end flow when a client starts an agent session:

```
Client                 API Gateway          Agent Runtime       Memory        Tool Service
  │                        │                     │                │               │
  │  POST /sessions        │                     │                │               │
  │───────────────────────►│                     │                │               │
  │                        │                     │                │               │
  │                        │  Auth + Rate Limit  │                │               │
  │                        │  Validate Request   │                │               │
  │                        │                     │                │               │
  │                        │  CreateSession(gRPC) │                │               │
  │                        │────────────────────►│                │               │
  │                        │                     │                │               │
  │  201 Created           │                     │  Start Temporal│               │
  │◄───────────────────────│                     │  Workflow      │               │
  │                        │                     │                │               │
  │  GET /sessions/:id/stream (SSE)              │                │               │
  │───────────────────────►│────────────────────►│                │               │
  │                        │                     │                │               │
  │                        │                     │── Step 1: ─────┤               │
  │                        │                     │  Load Memory   │               │
  │                        │                     │  (Episodic +   │               │
  │  event: memory_read    │                     │   Semantic)    │               │
  │◄─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─│◄─ ─ ─ ─ ─ ─ ─ ─ ─│◄───────────────│               │
  │                        │                     │                │               │
  │                        │                     │── Step 2: ─────┤               │
  │                        │                     │  LLM Call      │               │
  │  event: thinking       │                     │  (with memory  │               │
  │◄─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─│◄─ ─ ─ ─ ─ ─ ─ ─ ─│  context)      │               │
  │                        │                     │                │               │
  │                        │                     │── Step 3: ─────┤───────────────┤
  │                        │                     │  Tool Call     │  Execute tool │
  │  event: tool_call      │                     │                │               │
  │◄─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─│◄─ ─ ─ ─ ─ ─ ─ ─ ─│                │               │
  │                        │                     │                │               │
  │  event: tool_result    │                     │◄───────────────┤◄──────────────│
  │◄─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─│◄─ ─ ─ ─ ─ ─ ─ ─ ─│                │               │
  │                        │                     │                │               │
  │                        │                     │── Step 4: ─────┤               │
  │                        │                     │  LLM Call      │               │
  │  event: message        │                     │  (with tool    │               │
  │◄─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─│◄─ ─ ─ ─ ─ ─ ─ ─ ─│  results)      │               │
  │                        │                     │                │               │
  │                        │                     │── Step 5: ─────┤               │
  │  event: memory_write   │                     │  Save to       │               │
  │◄─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─│◄─ ─ ─ ─ ─ ─ ─ ─ ─│  Working Memory│               │
  │                        │                     │────────────────►               │
  │                        │                     │                │               │
  │  event: done           │                     │  Consolidate   │               │
  │◄─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─│◄─ ─ ─ ─ ─ ─ ─ ─ ─│  Working →     │               │
  │                        │                     │  Episodic      │               │
  │                        │                     │────────────────►               │
```

---

## Technology Choices

| Component | Technology | Rationale |
|-----------|------------|-----------|
| Backend language | Go | Goroutine concurrency, fast compilation, small binaries, K8s ecosystem native |
| API Gateway | Go + Envoy | Custom business logic in Go, L7 proxy in Envoy |
| Durable execution | Temporal | Battle-tested (Uber/Stripe), crash-proof workflows, built-in retry |
| Primary database | PostgreSQL + Citus | ACID, pgvector, mature ecosystem. Citus for tenant-based sharding |
| Cache / Working memory | DragonflyDB | Redis-compatible, 25x memory efficiency, multi-threaded |
| Vector database | Qdrant | Purpose-built, HNSW + quantization, multi-tenancy via filtering |
| Event streaming | Redpanda (Kafka-compatible) | No JVM, lower latency, full Kafka API compatibility |
| Analytics | ClickHouse | Columnar, fast aggregations, handles metrics + events |
| Object storage | S3 / R2 | Cheapest large blob storage for checkpoints and artifacts |
| Frontend | Next.js 15 | React ecosystem, SSR, great DX |
| Infrastructure | Pulumi (TypeScript) | Real programming language for IaC, testable, loops/conditionals |
| Container orchestration | Kubernetes (EKS/GKE) | Industry standard, Karpenter autoscaling |
| Service mesh | Istio | mTLS, traffic management, observability |
| CI/CD | GitHub Actions → ArgoCD | GitOps deployment model |
| Observability | OpenTelemetry → Grafana stack | Vendor-neutral instrumentation, Grafana for dashboards |

---

## Deployment Model

### Cell-Based Architecture

The platform uses a cell-based architecture for global scale and blast-radius isolation:

```
                     ┌───────────────────┐
                     │  Global Control    │
                     │  Plane             │
                     │  • Cell registry   │
                     │  • Tenant → Cell   │
                     │  • Feature flags   │
                     └────────┬──────────┘
                              │
           ┌──────────────────┼──────────────────┐
           │                  │                   │
  ┌────────▼────────┐ ┌──────▼──────┐ ┌─────────▼───────┐
  │  Cell: US-EAST  │ │ Cell: EU    │ │  Cell: APAC     │
  │  ~10K tenants   │ │ ~10K tenants│ │  ~10K tenants   │
  │  All services   │ │ All services│ │  All services   │
  │  Own databases  │ │ Own DBs     │ │  Own databases  │
  └─────────────────┘ └─────────────┘ └─────────────────┘
```

Each cell is a complete, independent deployment containing all services and databases. Cells don't share data-plane resources. This provides:

- **Blast-radius isolation**: A failure in one cell affects at most ~10K tenants
- **Data residency**: EU customer data stays in EU cells (GDPR)
- **Independent deployment**: Roll out changes cell-by-cell
- **Horizontal scaling**: More capacity = more cells

### Progressive Deployment

Changes are deployed cell-by-cell with automated rollback:

1. **Canary cell** (internal traffic) — bake 30 minutes
2. **Smallest production cell** — bake 1 hour
3. **All remaining cells** — automated rollout
4. **Automatic rollback** on error rate > 1% or p99 latency > 2x baseline

---

## Security Model

| Layer | Controls |
|-------|----------|
| **Network** | TLS 1.3 everywhere, mTLS between services, zero-trust network policies, DDoS protection |
| **Application** | Input validation (JSON Schema), output sanitization, OWASP protections |
| **Data** | AES-256-GCM at rest, TLS in transit, Row-Level Security per tenant, PII redaction |
| **Agent sandbox** | gVisor/Firecracker containers, no network by default, resource limits |
| **Compliance** | SOC 2 Type II, GDPR, HIPAA (enterprise), immutable audit logs |

---

## Scalability Targets

| Dimension | Phase 1 (MVP) | Phase 3 (Year 1) | Phase 4 (Year 2+) |
|-----------|---------------|-------------------|---------------------|
| Tenants | 1,000 | 100,000 | 1,000,000+ |
| Concurrent sessions | 1,000 | 50,000 | 500,000+ |
| API requests/sec | 1,000 | 50,000 | 500,000+ |
| Memory entries | Millions | Billions | Tens of billions |
| Regions | 1 | 3 | 5+ |

---

## Further Reading

- [ADR-001: Cell-Based Architecture](ADR-001-cell-based-architecture.md)
- [ADR-002: Go as Primary Language](ADR-002-go-primary-language.md)
- [ADR-003: Tiered Memory System](ADR-003-tiered-memory-system.md)
- [ADR-004: Durable Execution with Temporal](ADR-004-durable-execution-temporal.md)
- [ADR-005: Build Agent Runtime from Scratch](ADR-005-build-agent-runtime.md)
- [API Reference (OpenAPI)](../api-reference/openapi.yaml)
- [Developer Quickstart](../guides/quickstart.md)
