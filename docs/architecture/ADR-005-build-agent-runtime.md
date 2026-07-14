# ADR-005: Build Agent Runtime from Scratch

**Date**: 2026-07-15
**Status**: Accepted
**Authors**: CTO / Principal Architect

## Context

The agent runtime — the core execution engine that orchestrates LLM calls, tool invocations, memory operations, and guardrails — is the heart of Kairox. We must decide whether to build it from scratch or build on top of an existing framework.

The existing ecosystem includes several open-source agent frameworks:

| Framework | Language | Stars | Maturity | Architecture |
|-----------|----------|-------|----------|-------------|
| LangGraph | Python | 8K+ | Growing | Graph-based state machine |
| CrewAI | Python | 20K+ | Popular | Role-based multi-agent |
| AutoGen | Python | 35K+ | Microsoft-backed | Conversation-based |
| OpenAI Agents SDK | Python | 15K+ | New | Tool-calling focused |
| Semantic Kernel | C#/Python | 22K+ | Microsoft | Plugin-based |

## Decision

**Build the agent runtime from scratch in Go.**

The agent runtime IS the core product. We need complete control over:

1. **Execution model**: Our durable execution (Temporal) integration requires deep control over the execution loop
2. **Memory integration**: The four-tier memory system needs to be woven into every step of the execution loop
3. **Streaming**: Real-time event streaming to clients requires custom SSE/WebSocket handling
4. **Multi-tenancy**: Every operation must be tenant-scoped, rate-limited, and metered
5. **Guardrails**: Input/output validation, PII detection, cost limits — integrated at the engine level
6. **Performance**: Go gives us the concurrency model we need; Python frameworks would require a polyglot architecture
7. **Model routing**: Provider-agnostic LLM abstraction with failover and cost optimization

### What We Build

```
Agent Runtime Engine
├── Execution Loop
│   ├── ReAct (Reasoning + Acting) loop
│   ├── Plan-then-Execute mode
│   └── Direct tool-calling mode
├── Model Router
│   ├── Provider abstraction (OpenAI, Anthropic, Google, etc.)
│   ├── Failover / fallback chains
│   ├── Cost-optimized routing
│   └── Streaming response handling
├── Context Window Manager
│   ├── Token counting
│   ├── Message windowing / truncation
│   ├── Summary-based compression
│   └── Memory-augmented context
├── Guardrail Engine
│   ├── Input validation (schema, content policy)
│   ├── Output filtering (PII, toxicity)
│   ├── Cost limits (per-turn, per-session)
│   └── Loop detection
├── Checkpoint Manager
│   └── Temporal workflow state persistence
└── Metrics Collector
    └── Tokens, latency, cost per step
```

### What We Don't Build (use existing)

- **LLM API clients**: Use provider SDKs (go-openai, anthropic-go)
- **Vector search**: Delegate to Qdrant/pgvector
- **Durable execution**: Delegate to Temporal
- **Observability**: OpenTelemetry instrumentation → external backends

## Alternatives Considered

### Fork LangGraph
- **Pros**: Mature state machine model, community, LangSmith integration
- **Cons**: Python (performance ceiling), tightly coupled to LangChain ecosystem, graph model may not fit all agent patterns, upstream breaking changes, no multi-tenancy, no built-in metering
- **Verdict**: Different design goals. LangGraph optimizes for developer experimentation; we optimize for production infrastructure.

### Wrap CrewAI
- **Pros**: Popular, good multi-agent patterns
- **Cons**: Python, role-based paradigm is opinionated, no durable execution, no streaming, limited customization of execution loop
- **Verdict**: Too opinionated for a platform that must support diverse agent architectures

### Extend AutoGen
- **Pros**: Microsoft backing, strong multi-agent communication
- **Cons**: Python, conversation-centric model doesn't fit all use cases, complex API, heavy dependency on OpenAI
- **Verdict**: Too tied to a specific agent interaction model

### Build on OpenAI Agents SDK
- **Pros**: Simple, well-designed, OpenAI ecosystem
- **Cons**: Python, tightly coupled to OpenAI models, early stage, limited extensibility
- **Verdict**: Vendor lock-in to OpenAI, which contradicts our provider-agnostic positioning

## Consequences

### Positive
- **Full control**: Every aspect of the execution loop is ours to optimize
- **Performance**: Go implementation handles 10-100x more concurrent sessions than Python
- **Deep integration**: Memory, guardrails, metering — all native, not bolted on
- **No upstream risk**: No dependency on external framework decisions
- **Competitive moat**: A production-grade Go agent runtime is a significant engineering asset

### Negative
- **Development time**: 2-3 months to reach feature parity with basic framework capabilities
- **No community**: Can't leverage framework community contributions
- **Maintenance burden**: All agent execution patterns (ReAct, tool calling, etc.) must be implemented and maintained by us

### Mitigations
- **Focused scope**: Start with ReAct loop only. Add plan-execute and other patterns incrementally.
- **Protocol compatibility**: Support MCP and OpenAI-compatible tool calling schemas so customers can reuse existing tool implementations
- **Open-source later**: Consider open-sourcing the runtime in Phase 3 to build community

## References

- [ReAct paper](https://arxiv.org/abs/2210.03629) — Foundation for our execution loop
- [Toolformer paper](https://arxiv.org/abs/2302.04761) — Tool-calling patterns
- [Model Context Protocol](https://modelcontextprotocol.io/) — Tool integration standard we'll support
