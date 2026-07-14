# ADR-003: Four-Tier Agent Memory Architecture

**Date**: 2026-07-15
**Status**: Accepted
**Authors**: CTO / Principal Architect

## Context

AI agents need memory to be useful beyond single-turn interactions. However, different types of information have fundamentally different characteristics:

| Information Type | Example | Access Pattern | Lifetime | Latency Need |
|-----------------|---------|----------------|----------|--------------|
| Current task state | "User asked about Q3 revenue" | Constant reads/writes | Minutes | <1ms |
| Past interactions | "Last week the user preferred charts" | Occasional reads | Weeks-months | <10ms |
| Domain knowledge | "Company policy on refunds" | Frequent reads, rare writes | Permanent | <50ms |
| Learned behaviors | "When asked about revenue, use SQL tool first" | Rare reads | Permanent | <100ms |

Existing agent frameworks (LangChain, CrewAI, AutoGen) treat memory as a single flat store — typically a vector database or conversation buffer. This is insufficient for production agents that need to:

- Maintain context within a session without blowing up token counts
- Remember past interactions across sessions
- Access organizational knowledge bases
- Learn from experience over time

## Decision

Implement a **four-tier memory architecture** inspired by human cognitive memory systems:

```
┌─────────────────────────────────────────────────────────────┐
│                   MEMORY QUERY ENGINE                        │
│          (Unified API — "SELECT FROM memory WHERE...")        │
├─────────────────┬─────────────────┬─────────────────────────┤
│                 │                 │                          │
│  ┌──────────────▼──┐ ┌───────────▼─────┐ ┌────────────────▼┐│
│  │ WORKING MEMORY  │ │EPISODIC MEMORY  │ │ SEMANTIC MEMORY ││
│  │                 │ │                 │ │                  ││
│  │ DragonflyDB     │ │ PostgreSQL      │ │ Qdrant           ││
│  │ TTL: session    │ │ TTL: configurable│ │ TTL: permanent   ││
│  │ Latency: <1ms   │ │ Latency: <10ms  │ │ Latency: <50ms   ││
│  └─────────────────┘ └─────────────────┘ └──────────────────┘│
│                                                              │
│  ┌─────────────────┐ ┌─────────────────────────────────────┐│
│  │PROCEDURAL MEMORY│ │      CONSOLIDATION ENGINE           ││
│  │                 │ │                                     ││
│  │ PostgreSQL      │ │ Working → Episodic (on session end) ││
│  │ TTL: permanent  │ │ Episodic → Semantic (async, LLM)   ││
│  │ Latency: <100ms │ │ Importance scoring + decay          ││
│  └─────────────────┘ └─────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

### Tier Specifications

#### Tier 1: Working Memory
- **Purpose**: Active session state — scratch variables, tool results, current goals
- **Store**: DragonflyDB (Redis-compatible, 25x memory efficient)
- **Schema**: Key-value with JSON values, namespaced by `session_id`
- **Lifecycle**: Created on session start, destroyed on session end (with consolidation)
- **Latency target**: <1ms
- **Max size**: 64KB per session (configurable)

#### Tier 2: Episodic Memory
- **Purpose**: Historical interaction records — what happened in past sessions
- **Store**: PostgreSQL (structured, queryable, ACID)
- **Schema**: `{summary, interaction, outcome, causal_chain, timestamp}`
- **Lifecycle**: Created from working memory on session end; TTL configurable (30 days default)
- **Latency target**: <10ms
- **Search**: Full-text search + vector similarity (via pgvector)

#### Tier 3: Semantic Memory
- **Purpose**: Long-term knowledge — domain facts, entity relationships, documents
- **Store**: Qdrant (purpose-built vector DB, HNSW indexing)
- **Schema**: `{text, source, entities, embedding, metadata}`
- **Lifecycle**: Permanent (or until explicitly deleted)
- **Latency target**: <50ms
- **Search**: Vector similarity with metadata filtering

#### Tier 4: Procedural Memory
- **Purpose**: Learned behaviors — tool usage patterns, user preferences, corrections
- **Store**: PostgreSQL (structured rules)
- **Schema**: `{pattern, action, conditions, success_rate, last_applied}`
- **Lifecycle**: Permanent, updated based on outcomes
- **Latency target**: <100ms (rarely accessed during execution)

### Memory Consolidation Engine

The consolidation engine is the intelligence layer that promotes memories between tiers:

1. **Working → Episodic** (synchronous, on session end):
   - Summarize the session interaction
   - Extract key decisions and outcomes
   - Store as a timestamped episodic entry

2. **Episodic → Semantic** (asynchronous, background worker):
   - Periodically analyze episodic memories
   - Extract recurring patterns, facts, and entity relationships
   - Deduplicate with existing semantic entries
   - Uses LLM for summarization and extraction

3. **Importance Scoring**:
   - Each memory has an `importance` score (0.0 to 1.0)
   - Factors: recency, access frequency, user feedback, outcome relevance
   - Low-importance memories decay and are eventually pruned

## Alternatives Considered

### Single Vector Store
- Store everything in one vector database
- **Pros**: Simple, one system to manage
- **Cons**: No latency tiers, no lifecycle management, expensive for ephemeral data, poor for structured queries
- **Verdict**: Insufficient for production use cases

### Conversation Buffer Only
- Keep last N messages as context
- **Pros**: Dead simple
- **Cons**: No long-term memory, no cross-session learning, context window limits
- **Verdict**: Only suitable for chatbots, not production agents

### RAG-Only Approach
- Store documents, retrieve relevant chunks on each turn
- **Pros**: Works well for knowledge retrieval
- **Cons**: Doesn't handle session state, behavioral learning, or interaction history
- **Verdict**: Semantic memory is one tier, but agents need more

## Consequences

### Positive
- **Competitive moat**: No other agent platform has a tiered memory system
- **Production-grade**: Different latency/lifecycle characteristics for different data types
- **Cost-efficient**: Ephemeral data in cheap Redis; permanent data in optimized stores
- **Queryable**: Unified API lets agents search across all tiers naturally
- **Learnable**: Agents improve over time through procedural memory

### Negative
- **Complexity**: Four storage systems to operate and keep consistent
- **Consolidation quality**: LLM-based consolidation may introduce errors
- **Cross-tier consistency**: Eventual consistency between tiers

### Mitigations
- **Managed services initially**: Use managed Redis, Postgres, Qdrant to reduce ops burden
- **Consolidation quality**: Human-in-the-loop review for high-importance memories; quality scoring
- **Consistency**: Clear documentation that cross-tier queries are eventually consistent; working memory is always authoritative for current session

## References

- [Cognitive architecture memory systems](https://en.wikipedia.org/wiki/Atkinson%E2%80%93Shiffrin_memory_model)
- [MemGPT paper](https://arxiv.org/abs/2310.08560) — Virtual context management for LLMs
- [Letta](https://www.letta.com/) — Agent memory management (inspiration, not dependency)
