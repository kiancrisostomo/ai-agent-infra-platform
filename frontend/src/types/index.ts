// ─── Enums ────────────────────────────────────────────────────────────────────

export enum RunStatus {
  PENDING = "pending",
  RUNNING = "running",
  COMPLETED = "completed",
  FAILED = "failed",
  CANCELLED = "cancelled",
}

export enum MemoryType {
  EPISODIC = "episodic",
  SEMANTIC = "semantic",
  PROCEDURAL = "procedural",
}

export enum AgentStatus {
  ACTIVE = "active",
  INACTIVE = "inactive",
  ARCHIVED = "archived",
}

// ─── Core Entities ────────────────────────────────────────────────────────────

export interface User {
  id: string;
  name: string;
  email: string;
  avatar_url?: string;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
}

export interface Tool {
  id: string;
  name: string;
  description: string;
  schema: Record<string, unknown>;
  is_enabled: boolean;
}

export interface Agent {
  id: string;
  name: string;
  description?: string;
  system_prompt: string;
  model: string;
  status: AgentStatus;
  tools: string[];
  project_id?: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
  last_run_at?: string;
  total_runs: number;
}

export interface AgentRun {
  id: string;
  agent_id: string;
  agent_name?: string;
  status: RunStatus;
  input: string;
  output?: string;
  error?: string;
  tokens_used?: number;
  duration_ms?: number;
  started_at: string;
  completed_at?: string;
  created_at: string;
}

export interface MemoryEntry {
  id: string;
  agent_id: string;
  agent_name?: string;
  type: MemoryType;
  content: string;
  embedding_id?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  created_at: string;
  last_used_at?: string;
  expires_at?: string;
}

// ─── API Wrappers ─────────────────────────────────────────────────────────────

export interface ApiResponse<T> {
  data: T;
  message?: string;
  success: boolean;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface ApiError {
  message: string;
  code?: string;
  status: number;
  details?: Record<string, string[]>;
}

// ─── Request DTOs ─────────────────────────────────────────────────────────────

export interface AgentCreate {
  name: string;
  description?: string;
  system_prompt: string;
  model: string;
  tools: string[];
  project_id?: string;
}

export interface AgentUpdate {
  name?: string;
  description?: string;
  system_prompt?: string;
  model?: string;
  tools?: string[];
  status?: AgentStatus;
}

export interface RunAgentRequest {
  input: string;
  session_id?: string;
  stream?: boolean;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface LoginRequest {
  email: string;
  password: string;
  remember_me?: boolean;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  confirm_password: string;
}

export interface MemorySearchRequest {
  query: string;
  agent_id?: string;
  type?: MemoryType;
  limit?: number;
}

export interface StoreMemoryRequest {
  agent_id: string;
  type: MemoryType;
  content: string;
  metadata?: Record<string, unknown>;
}

// ─── UI Helpers ───────────────────────────────────────────────────────────────

export interface NavItem {
  label: string;
  href: string;
  icon: string;
  badge?: number;
}

export interface StatsCard {
  title: string;
  value: number | string;
  delta?: number;
  deltaLabel?: string;
  icon: string;
  color: "violet" | "cyan" | "success" | "warning";
}

export type ModelOption = {
  id: string;
  name: string;
  provider: "openai" | "anthropic" | "google" | "mistral";
  contextWindow: number;
};

export const MODEL_OPTIONS: ModelOption[] = [
  { id: "gpt-4o", name: "GPT-4o", provider: "openai", contextWindow: 128000 },
  { id: "gpt-4o-mini", name: "GPT-4o Mini", provider: "openai", contextWindow: 128000 },
  { id: "claude-3-5-sonnet-20241022", name: "Claude 3.5 Sonnet", provider: "anthropic", contextWindow: 200000 },
  { id: "claude-3-haiku-20240307", name: "Claude 3 Haiku", provider: "anthropic", contextWindow: 200000 },
  { id: "gemini-1.5-pro", name: "Gemini 1.5 Pro", provider: "google", contextWindow: 1000000 },
  { id: "mistral-large-latest", name: "Mistral Large", provider: "mistral", contextWindow: 32000 },
];

export const TOOL_OPTIONS = [
  { id: "web_search", name: "Web Search", description: "Search the web for real-time information" },
  { id: "code_interpreter", name: "Code Interpreter", description: "Execute Python code in a sandbox" },
  { id: "file_reader", name: "File Reader", description: "Read and parse file contents" },
  { id: "calculator", name: "Calculator", description: "Perform mathematical calculations" },
  { id: "memory_store", name: "Memory Store", description: "Store and retrieve agent memories" },
  { id: "http_request", name: "HTTP Request", description: "Make HTTP requests to external APIs" },
  { id: "sql_query", name: "SQL Query", description: "Execute SQL queries against databases" },
  { id: "vector_search", name: "Vector Search", description: "Semantic search over embeddings" },
];
