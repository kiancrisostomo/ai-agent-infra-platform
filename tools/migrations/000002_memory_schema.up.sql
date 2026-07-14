-- ─────────────────────────────────────────────────────────────
-- Kairox Memory Schema
-- Migration: 000002_memory_schema
-- ─────────────────────────────────────────────────────────────

-- Enable pgvector extension (requires pgvector/pgvector image)
CREATE EXTENSION IF NOT EXISTS vector;

-- ─── Enums ─────────────────────────────────────────────────

CREATE TYPE memory_tier AS ENUM ('working', 'episodic', 'semantic', 'procedural');

-- ─── Memory Entries ────────────────────────────────────────

CREATE TABLE memory_entries (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id     UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    agent_id      UUID NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
    session_id    UUID REFERENCES sessions(id) ON DELETE SET NULL,
    tier          memory_tier NOT NULL,
    namespace     TEXT NOT NULL DEFAULT 'default',

    -- Content
    content       JSONB NOT NULL,
    -- content schema varies by tier:
    -- working:    { "key": "...", "value": ... }
    -- episodic:   { "summary": "...", "interaction": {...}, "outcome": "..." }
    -- semantic:   { "text": "...", "source": "...", "entities": [...] }
    -- procedural: { "pattern": "...", "action": "...", "success_rate": 0.95 }

    -- Vector embedding for semantic search
    embedding     vector(1536),

    -- Importance scoring (0.0 = trivial, 1.0 = critical)
    importance    FLOAT NOT NULL DEFAULT 0.5
        CHECK (importance >= 0.0 AND importance <= 1.0),

    -- Access tracking for LRU-style decay
    access_count  INT NOT NULL DEFAULT 0,
    last_accessed TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Lifecycle
    expires_at    TIMESTAMPTZ,  -- NULL = no expiration
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Extensible metadata
    metadata      JSONB NOT NULL DEFAULT '{}'
    -- metadata examples:
    -- { "source_session": "...", "consolidation_run": "...", "tags": [...] }
);

-- ─── Indexes ───────────────────────────────────────────────

-- Primary access pattern: query by tenant + agent + tier
CREATE INDEX idx_memory_tenant_agent_tier
    ON memory_entries (tenant_id, agent_id, tier);

-- Namespace-based queries (e.g., "company-docs" knowledge base)
CREATE INDEX idx_memory_tenant_namespace
    ON memory_entries (tenant_id, namespace);

-- Session-scoped memory (working memory within a session)
CREATE INDEX idx_memory_session
    ON memory_entries (session_id)
    WHERE session_id IS NOT NULL;

-- TTL reaper: find expired entries
CREATE INDEX idx_memory_expires_at
    ON memory_entries (expires_at)
    WHERE expires_at IS NOT NULL;

-- Importance-based retrieval (most important memories first)
CREATE INDEX idx_memory_importance
    ON memory_entries (tenant_id, agent_id, importance DESC, last_accessed DESC);

-- HNSW vector index for fast approximate nearest neighbor search
-- Using cosine distance (most common for text embeddings)
CREATE INDEX idx_memory_embedding_hnsw
    ON memory_entries
    USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);

-- ─── Triggers ──────────────────────────────────────────────

CREATE TRIGGER trg_memory_entries_updated_at
    BEFORE UPDATE ON memory_entries
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ─── Row-Level Security ───────────────────────────────────

ALTER TABLE memory_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_memory ON memory_entries
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

-- ─── Memory Consolidation Log ─────────────────────────────
-- Tracks memory promotion between tiers (working→episodic, episodic→semantic)

CREATE TABLE memory_consolidation_runs (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    agent_id        UUID NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
    source_tier     memory_tier NOT NULL,
    target_tier     memory_tier NOT NULL,
    entries_processed INT NOT NULL DEFAULT 0,
    entries_promoted  INT NOT NULL DEFAULT 0,
    entries_discarded INT NOT NULL DEFAULT 0,
    status          TEXT NOT NULL DEFAULT 'running',  -- running, completed, failed
    error           TEXT,
    started_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at    TIMESTAMPTZ,

    CHECK (source_tier != target_tier)
);

CREATE INDEX idx_consolidation_tenant_agent
    ON memory_consolidation_runs (tenant_id, agent_id);

ALTER TABLE memory_consolidation_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_consolidation ON memory_consolidation_runs
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);
