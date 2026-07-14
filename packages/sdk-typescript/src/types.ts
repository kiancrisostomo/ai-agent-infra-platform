// ─────────────────────────────────────────────────────────────
// Kairox TypeScript SDK — Type Definitions
// ─────────────────────────────────────────────────────────────

// ─── Core Enums ───────────────────────────────────────────

export type AgentStatus = 'draft' | 'active' | 'deprecated' | 'archived';
export type SessionState = 'created' | 'running' | 'waiting' | 'suspended' | 'completed' | 'failed' | 'cancelled';
export type StepType = 'llm_call' | 'tool_call' | 'memory_read' | 'memory_write' | 'human_input' | 'decision' | 'guardrail_check' | 'checkpoint';
export type MemoryTier = 'working' | 'episodic' | 'semantic' | 'procedural';

// ─── Token Usage ──────────────────────────────────────────

export interface TokenUsage {
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  cost_usd: number;
}

// ─── Pagination ───────────────────────────────────────────

export interface PaginationParams {
  cursor?: string;
  limit?: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  has_more: boolean;
  next_cursor?: string;
}

// ─── Agent ────────────────────────────────────────────────

export interface AgentMemoryConfig {
  episodic?: boolean;
  semantic?: {
    enabled: boolean;
    namespace?: string;
  };
  procedural?: boolean;
}

export interface AgentGuardrails {
  max_tokens_per_turn?: number;
  max_steps?: number;
  max_cost_usd?: number;
}

export interface AgentModelParams {
  temperature?: number;
  max_tokens?: number;
  top_p?: number;
}

export interface AgentCreateParams {
  name: string;
  model: string;
  project_id?: string;
  system_prompt?: string;
  tools?: string[];
  memory?: AgentMemoryConfig;
  guardrails?: AgentGuardrails;
  model_params?: AgentModelParams;
}

export interface AgentUpdateParams {
  name?: string;
  model?: string;
  system_prompt?: string;
  tools?: string[];
  memory?: AgentMemoryConfig;
  guardrails?: AgentGuardrails;
  model_params?: AgentModelParams;
  status?: AgentStatus;
}

export interface Agent {
  id: string;
  project_id?: string;
  name: string;
  version: string;
  model: string;
  system_prompt?: string;
  tools: string[];
  memory: AgentMemoryConfig;
  guardrails: AgentGuardrails;
  model_params: AgentModelParams;
  status: AgentStatus;
  created_at: string;
  updated_at: string;
}

// ─── Session ──────────────────────────────────────────────

export interface SessionCreateParams {
  agent_id: string;
  input: {
    message: string;
    [key: string]: unknown;
  };
  metadata?: Record<string, unknown>;
  stream?: boolean;
}

export interface Session {
  id: string;
  agent_id: string;
  state: SessionState;
  input: Record<string, unknown>;
  output?: {
    message?: string;
    artifacts?: Record<string, unknown>[];
  };
  error?: {
    code: string;
    message: string;
  };
  token_usage: TokenUsage;
  parent_session_id?: string;
  metadata: Record<string, unknown>;
  started_at: string;
  completed_at?: string;
  created_at: string;
}

// ─── Step ─────────────────────────────────────────────────

export interface Step {
  id: string;
  session_id: string;
  sequence_num: number;
  type: StepType;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  duration_ms?: number;
  token_usage?: TokenUsage;
  error?: Record<string, unknown>;
  created_at: string;
}

// ─── Memory ───────────────────────────────────────────────

export interface MemoryCreateParams {
  tier: MemoryTier;
  content: Record<string, unknown>;
  namespace?: string;
  importance?: number;
  expires_at?: string;
  metadata?: Record<string, unknown>;
}

export interface MemoryEntry {
  id: string;
  agent_id: string;
  session_id?: string;
  tier: MemoryTier;
  namespace: string;
  content: Record<string, unknown>;
  importance: number;
  access_count: number;
  last_accessed: string;
  expires_at?: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface MemorySearchParams {
  query: string;
  tier?: MemoryTier;
  namespace?: string;
  limit?: number;
  min_importance?: number;
}

export interface MemorySearchResult {
  entry: MemoryEntry;
  score: number;
}

// ─── Tool ─────────────────────────────────────────────────

export interface ToolCreateParams {
  name: string;
  version?: string;
  description?: string;
  input_schema: Record<string, unknown>;
  output_schema?: Record<string, unknown>;
  endpoint_url?: string;
  auth_config?: Record<string, unknown>;
  sandbox?: boolean;
  timeout_ms?: number;
  is_public?: boolean;
}

export interface Tool {
  id: string;
  name: string;
  version: string;
  description?: string;
  input_schema: Record<string, unknown>;
  output_schema?: Record<string, unknown>;
  endpoint_url?: string;
  sandbox: boolean;
  timeout_ms: number;
  is_public: boolean;
  created_at: string;
}

// ─── Usage ────────────────────────────────────────────────

export interface UsageParams {
  start_date: string;
  end_date: string;
}

export interface Usage {
  total_sessions: number;
  total_tokens: number;
  total_cost_usd: number;
  period: {
    start: string;
    end: string;
  };
}

export interface UsageBreakdownParams {
  start_date: string;
  end_date: string;
  group_by?: 'agent' | 'model' | 'day';
}

export interface UsageBreakdownEntry {
  group: string;
  sessions: number;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  cost_usd: number;
}

export interface UsageBreakdown {
  entries: UsageBreakdownEntry[];
  period: {
    start: string;
    end: string;
  };
}

// ─── Streaming Events ─────────────────────────────────────

export type SessionEvent =
  | { type: 'thinking'; content: string }
  | { type: 'tool_call'; tool: string; input: Record<string, unknown>; step_id: string }
  | { type: 'tool_result'; tool: string; output: Record<string, unknown>; step_id: string; duration_ms: number }
  | { type: 'message'; content: string; is_partial: boolean }
  | { type: 'memory'; operation: 'read' | 'write'; tier: MemoryTier; namespace: string }
  | { type: 'state_change'; previous: SessionState; current: SessionState }
  | { type: 'error'; code: string; message: string; is_retryable: boolean }
  | { type: 'done'; usage: TokenUsage; total_steps: number; duration_ms: number };

// ─── Error Types ──────────────────────────────────────────

export interface KairoxErrorData {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
}

// ─── Client Options ───────────────────────────────────────

export interface KairoxOptions {
  /** API key (format: kx_live_... or kx_test_...) */
  apiKey: string;
  /** Base URL override (default: https://api.kairox.com/v1) */
  baseUrl?: string;
  /** Request timeout in ms (default: 30000) */
  timeout?: number;
  /** Maximum retries for transient errors (default: 3) */
  maxRetries?: number;
  /** Custom headers to include in every request */
  defaultHeaders?: Record<string, string>;
}
