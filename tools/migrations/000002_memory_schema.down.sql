-- ─────────────────────────────────────────────────────────────
-- Kairox Memory Schema — Rollback
-- Migration: 000002_memory_schema (down)
-- ─────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS tenant_isolation_consolidation ON memory_consolidation_runs;
DROP POLICY IF EXISTS tenant_isolation_memory ON memory_entries;

DROP TABLE IF EXISTS memory_consolidation_runs CASCADE;
DROP TABLE IF EXISTS memory_entries CASCADE;

DROP TYPE IF EXISTS memory_tier;
