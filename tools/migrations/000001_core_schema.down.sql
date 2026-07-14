-- ─────────────────────────────────────────────────────────────
-- Kairox Core Schema — Rollback
-- Migration: 000001_core_schema (down)
-- ─────────────────────────────────────────────────────────────

-- Drop policies
DROP POLICY IF EXISTS tenant_isolation_tools ON tools;
DROP POLICY IF EXISTS tenant_isolation_webhooks ON webhook_endpoints;
DROP POLICY IF EXISTS tenant_isolation_api_keys ON api_keys;
DROP POLICY IF EXISTS tenant_isolation_steps ON steps;
DROP POLICY IF EXISTS tenant_isolation_sessions ON sessions;
DROP POLICY IF EXISTS tenant_isolation_agent_versions ON agent_versions;
DROP POLICY IF EXISTS tenant_isolation_agents ON agents;
DROP POLICY IF EXISTS tenant_isolation_projects ON projects;

-- Drop tables in reverse dependency order
DROP TABLE IF EXISTS tools CASCADE;
DROP TABLE IF EXISTS webhook_endpoints CASCADE;
DROP TABLE IF EXISTS api_keys CASCADE;
DROP TABLE IF EXISTS steps CASCADE;
DROP TABLE IF EXISTS sessions CASCADE;
DROP TABLE IF EXISTS agent_versions CASCADE;
DROP TABLE IF EXISTS agents CASCADE;
DROP TABLE IF EXISTS projects CASCADE;
DROP TABLE IF EXISTS tenants CASCADE;

-- Drop enums
DROP TYPE IF EXISTS step_type;
DROP TYPE IF EXISTS session_state;
DROP TYPE IF EXISTS agent_status;
DROP TYPE IF EXISTS project_environment;
DROP TYPE IF EXISTS tenant_status;
DROP TYPE IF EXISTS tenant_plan;

-- Drop function
DROP FUNCTION IF EXISTS update_updated_at_column();
