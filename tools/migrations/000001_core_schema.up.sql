-- ─────────────────────────────────────────────────────────────
-- Kairox Core Schema
-- Migration: 000001_core_schema
-- ─────────────────────────────────────────────────────────────

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── Enums ─────────────────────────────────────────────────

CREATE TYPE tenant_plan AS ENUM ('free', 'pro', 'enterprise');
CREATE TYPE tenant_status AS ENUM ('active', 'suspended', 'deleted');
CREATE TYPE project_environment AS ENUM ('development', 'staging', 'production');
CREATE TYPE agent_status AS ENUM ('draft', 'active', 'deprecated', 'archived');
CREATE TYPE session_state AS ENUM (
    'created', 'running', 'waiting', 'suspended',
    'completed', 'failed', 'cancelled'
);
CREATE TYPE step_type AS ENUM (
    'llm_call', 'tool_call', 'memory_read', 'memory_write',
    'human_input', 'decision', 'guardrail_check', 'checkpoint'
);

-- ─── Utility: auto-update updated_at trigger ───────────────

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ─── Tenants ───────────────────────────────────────────────

CREATE TABLE tenants (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name        TEXT NOT NULL,
    slug        TEXT NOT NULL UNIQUE,
    plan        tenant_plan NOT NULL DEFAULT 'free',
    cell_id     TEXT NOT NULL DEFAULT 'us-east-1',
    settings    JSONB NOT NULL DEFAULT '{}',
    status      tenant_status NOT NULL DEFAULT 'active',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tenants_slug ON tenants (slug);
CREATE INDEX idx_tenants_cell_id ON tenants (cell_id);
CREATE INDEX idx_tenants_status ON tenants (status) WHERE status = 'active';

CREATE TRIGGER trg_tenants_updated_at
    BEFORE UPDATE ON tenants
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ─── Projects ──────────────────────────────────────────────

CREATE TABLE projects (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id   UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name        TEXT NOT NULL,
    environment project_environment NOT NULL DEFAULT 'development',
    settings    JSONB NOT NULL DEFAULT '{}',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (tenant_id, name, environment)
);

CREATE INDEX idx_projects_tenant_id ON projects (tenant_id);

CREATE TRIGGER trg_projects_updated_at
    BEFORE UPDATE ON projects
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ─── Agents ────────────────────────────────────────────────

CREATE TABLE agents (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id  UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    tenant_id   UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name        TEXT NOT NULL,
    version     TEXT NOT NULL DEFAULT '0.1.0',
    config      JSONB NOT NULL DEFAULT '{}',
    -- config schema:
    -- {
    --   "model": "anthropic/claude-sonnet-4",
    --   "system_prompt": "...",
    --   "tools": ["web_search", "calculator"],
    --   "memory": { "episodic": true, "semantic": { "namespace": "docs" } },
    --   "guardrails": { "max_tokens": 4096, "max_steps": 50 },
    --   "model_params": { "temperature": 0.7, "max_tokens": 4096 }
    -- }
    status      agent_status NOT NULL DEFAULT 'draft',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_agents_tenant_id ON agents (tenant_id);
CREATE INDEX idx_agents_project_id ON agents (project_id);
CREATE INDEX idx_agents_tenant_status ON agents (tenant_id, status);

CREATE TRIGGER trg_agents_updated_at
    BEFORE UPDATE ON agents
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ─── Agent Versions (immutable snapshots) ──────────────────

CREATE TABLE agent_versions (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agent_id    UUID NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
    tenant_id   UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    version     TEXT NOT NULL,
    config      JSONB NOT NULL,
    changelog   TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (agent_id, version)
);

CREATE INDEX idx_agent_versions_agent_id ON agent_versions (agent_id);

-- ─── Sessions ──────────────────────────────────────────────

CREATE TABLE sessions (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agent_id          UUID NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
    tenant_id         UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    agent_version_id  UUID REFERENCES agent_versions(id),
    state             session_state NOT NULL DEFAULT 'created',
    input             JSONB NOT NULL DEFAULT '{}',
    output            JSONB,
    checkpoint_key    TEXT,  -- S3 key for checkpoint blob
    token_usage       JSONB NOT NULL DEFAULT '{"input_tokens": 0, "output_tokens": 0, "total_tokens": 0, "cost_usd": 0}',
    error             JSONB,
    parent_session_id UUID REFERENCES sessions(id),
    metadata          JSONB NOT NULL DEFAULT '{}',
    started_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at      TIMESTAMPTZ,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sessions_tenant_id ON sessions (tenant_id);
CREATE INDEX idx_sessions_agent_id ON sessions (agent_id);
CREATE INDEX idx_sessions_tenant_state ON sessions (tenant_id, state);
CREATE INDEX idx_sessions_parent ON sessions (parent_session_id) WHERE parent_session_id IS NOT NULL;
CREATE INDEX idx_sessions_created_at ON sessions (tenant_id, created_at DESC);

CREATE TRIGGER trg_sessions_updated_at
    BEFORE UPDATE ON sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ─── Steps (execution trace) ──────────────────────────────

CREATE TABLE steps (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id    UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    tenant_id     UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    sequence_num  INT NOT NULL,
    type          step_type NOT NULL,
    input         JSONB NOT NULL DEFAULT '{}',
    output        JSONB,
    duration_ms   INT,
    token_usage   JSONB,
    error         JSONB,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (session_id, sequence_num)
);

CREATE INDEX idx_steps_session_id ON steps (session_id, sequence_num);
CREATE INDEX idx_steps_tenant_id ON steps (tenant_id);
CREATE INDEX idx_steps_type ON steps (session_id, type);

-- ─── API Keys ──────────────────────────────────────────────

CREATE TABLE api_keys (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    project_id          UUID REFERENCES projects(id) ON DELETE CASCADE,
    key_hash            TEXT NOT NULL UNIQUE,  -- SHA-256 hash, never store plaintext
    key_prefix          TEXT NOT NULL,         -- First 12 chars (e.g., "kx_live_a3b8")
    name                TEXT NOT NULL,
    scopes              TEXT[] NOT NULL DEFAULT ARRAY['agents:read', 'agents:write', 'sessions:read', 'sessions:write', 'memory:read', 'memory:write'],
    rate_limit_override JSONB,                -- { "rpm": 1000, "rpd": 100000 }
    last_used_at        TIMESTAMPTZ,
    expires_at          TIMESTAMPTZ,
    revoked_at          TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_api_keys_key_hash ON api_keys (key_hash);
CREATE INDEX idx_api_keys_tenant_id ON api_keys (tenant_id);
CREATE INDEX idx_api_keys_prefix ON api_keys (key_prefix);

CREATE TRIGGER trg_api_keys_updated_at
    BEFORE UPDATE ON api_keys
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ─── Webhook Endpoints ────────────────────────────────────

CREATE TABLE webhook_endpoints (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id   UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    url         TEXT NOT NULL,
    events      TEXT[] NOT NULL,  -- e.g., ['session.completed', 'session.failed']
    secret      TEXT NOT NULL,    -- HMAC signing secret
    active      BOOLEAN NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_webhook_endpoints_tenant_id ON webhook_endpoints (tenant_id);

-- ─── Tool Registry ────────────────────────────────────────

CREATE TABLE tools (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id   UUID REFERENCES tenants(id) ON DELETE CASCADE,  -- NULL = system/marketplace tool
    name        TEXT NOT NULL,
    version     TEXT NOT NULL DEFAULT '1.0.0',
    description TEXT,
    input_schema  JSONB NOT NULL,   -- JSON Schema for input validation
    output_schema JSONB,            -- JSON Schema for output validation
    endpoint_url  TEXT,             -- HTTP endpoint for the tool
    auth_config   JSONB,            -- Auth requirements
    sandbox       BOOLEAN NOT NULL DEFAULT false,
    rate_limit    JSONB,            -- { "rpm": 100 }
    timeout_ms    INT NOT NULL DEFAULT 30000,
    is_public     BOOLEAN NOT NULL DEFAULT false,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (tenant_id, name, version)
);

CREATE INDEX idx_tools_tenant_id ON tools (tenant_id);
CREATE INDEX idx_tools_public ON tools (is_public) WHERE is_public = true;

CREATE TRIGGER trg_tools_updated_at
    BEFORE UPDATE ON tools
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ─── Row-Level Security ───────────────────────────────────
-- Enable RLS on all tenant-scoped tables. Policies enforce that
-- queries can only access rows matching the current tenant context.

ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_endpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE tools ENABLE ROW LEVEL SECURITY;

-- Policies use a session variable: SET app.current_tenant_id = '<uuid>';
-- This is set by the application on each request after auth.

CREATE POLICY tenant_isolation_projects ON projects
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation_agents ON agents
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation_agent_versions ON agent_versions
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation_sessions ON sessions
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation_steps ON steps
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation_api_keys ON api_keys
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation_webhooks ON webhook_endpoints
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation_tools ON tools
    USING (tenant_id IS NULL OR tenant_id = current_setting('app.current_tenant_id')::UUID);
