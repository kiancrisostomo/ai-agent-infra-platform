// ─────────────────────────────────────────────────────────────
// Kairox TypeScript SDK
// ─────────────────────────────────────────────────────────────
// The official TypeScript/JavaScript SDK for the Kairox API.
//
// Usage:
//   import Kairox from '@kairox/sdk';
//   const kairox = new Kairox({ apiKey: 'kx_live_...' });
//   const agent = await kairox.agents.create({ name: 'my-agent', model: 'anthropic/claude-sonnet-4' });
// ─────────────────────────────────────────────────────────────

import { HttpClient } from './client';
import type {
  KairoxOptions,
  Agent,
  AgentCreateParams,
  AgentUpdateParams,
  AgentStatus,
  Session,
  SessionCreateParams,
  Step,
  MemoryEntry,
  MemoryCreateParams,
  MemorySearchParams,
  MemorySearchResult,
  MemoryTier,
  Tool,
  ToolCreateParams,
  Usage,
  UsageParams,
  UsageBreakdown,
  UsageBreakdownParams,
  SessionEvent,
  PaginationParams,
  PaginatedResponse,
} from './types';

// ─── Resource: Agents ─────────────────────────────────────

class AgentsResource {
  constructor(private readonly client: HttpClient) {}

  /** Create a new agent. */
  async create(params: AgentCreateParams): Promise<Agent> {
    return this.client.request<Agent>('POST', '/agents', { body: params });
  }

  /** Get an agent by ID. */
  async get(agentId: string): Promise<Agent> {
    return this.client.request<Agent>('GET', `/agents/${agentId}`);
  }

  /** List agents with optional filters. */
  async list(
    params?: PaginationParams & { status?: AgentStatus; project_id?: string },
  ): Promise<PaginatedResponse<Agent>> {
    return this.client.request<PaginatedResponse<Agent>>('GET', '/agents', {
      query: params as Record<string, string | number | boolean | undefined>,
    });
  }

  /** Update an agent's configuration. */
  async update(agentId: string, params: AgentUpdateParams): Promise<Agent> {
    return this.client.request<Agent>('PATCH', `/agents/${agentId}`, { body: params });
  }

  /** Delete an agent (soft delete). */
  async delete(agentId: string): Promise<void> {
    return this.client.request<void>('DELETE', `/agents/${agentId}`);
  }
}

// ─── Resource: Sessions ───────────────────────────────────

class SessionsResource {
  constructor(private readonly client: HttpClient) {}

  /** Start a new agent session. */
  async create(params: SessionCreateParams): Promise<Session> {
    return this.client.request<Session>('POST', `/agents/${params.agent_id}/sessions`, {
      body: { input: params.input, metadata: params.metadata, stream: params.stream },
    });
  }

  /** Get a session by ID. */
  async get(sessionId: string): Promise<Session> {
    return this.client.request<Session>('GET', `/sessions/${sessionId}`);
  }

  /** List sessions for an agent. */
  async list(
    agentId: string,
    params?: PaginationParams & { state?: string },
  ): Promise<PaginatedResponse<Session>> {
    return this.client.request<PaginatedResponse<Session>>('GET', `/agents/${agentId}/sessions`, {
      query: params as Record<string, string | number | boolean | undefined>,
    });
  }

  /** Send a human-in-the-loop message to a waiting session. */
  async sendMessage(sessionId: string, content: string, metadata?: Record<string, unknown>): Promise<Session> {
    return this.client.request<Session>('POST', `/sessions/${sessionId}/messages`, {
      body: { content, metadata },
    });
  }

  /** Cancel a running session. */
  async cancel(sessionId: string): Promise<Session> {
    return this.client.request<Session>('POST', `/sessions/${sessionId}/cancel`);
  }

  /** Get execution trace (steps) for a session. */
  async steps(sessionId: string, params?: PaginationParams): Promise<PaginatedResponse<Step>> {
    return this.client.request<PaginatedResponse<Step>>('GET', `/sessions/${sessionId}/steps`, {
      query: params as Record<string, string | number | boolean | undefined>,
    });
  }

  /**
   * Run a session synchronously — starts the session and polls until completion.
   * Convenience method for simple use cases.
   */
  async run(params: SessionCreateParams & { pollIntervalMs?: number }): Promise<Session> {
    const session = await this.create(params);
    const interval = params.pollIntervalMs ?? 1000;

    while (true) {
      const current = await this.get(session.id);
      if (['completed', 'failed', 'cancelled'].includes(current.state)) {
        return current;
      }
      await new Promise((r) => setTimeout(r, interval));
    }
  }

  /**
   * Stream real-time execution events from a session via SSE.
   * Returns an async iterable of SessionEvent objects.
   */
  async *stream(sessionId: string): AsyncGenerator<SessionEvent, void, undefined> {
    for await (const data of this.client.stream(`/sessions/${sessionId}/stream`)) {
      if (data === '[DONE]') return;
      try {
        yield JSON.parse(data) as SessionEvent;
      } catch {
        // Skip malformed events
      }
    }
  }
}

// ─── Resource: Memory ─────────────────────────────────────

class MemoryResource {
  constructor(private readonly client: HttpClient) {}

  /** Store a memory entry for an agent. */
  async create(agentId: string, params: MemoryCreateParams): Promise<MemoryEntry> {
    return this.client.request<MemoryEntry>('POST', `/agents/${agentId}/memory`, { body: params });
  }

  /** Query memory entries with filters. */
  async list(
    agentId: string,
    params?: PaginationParams & { tier?: MemoryTier; namespace?: string },
  ): Promise<PaginatedResponse<MemoryEntry>> {
    return this.client.request<PaginatedResponse<MemoryEntry>>('GET', `/agents/${agentId}/memory`, {
      query: params as Record<string, string | number | boolean | undefined>,
    });
  }

  /** Semantic search over agent memory. */
  async search(agentId: string, params: MemorySearchParams): Promise<{ results: MemorySearchResult[] }> {
    return this.client.request<{ results: MemorySearchResult[] }>(
      'POST',
      `/agents/${agentId}/memory/search`,
      { body: params },
    );
  }

  /** Delete a memory entry. */
  async delete(agentId: string, memoryId: string): Promise<void> {
    return this.client.request<void>('DELETE', `/agents/${agentId}/memory/${memoryId}`);
  }
}

// ─── Resource: Tools ──────────────────────────────────────

class ToolsResource {
  constructor(private readonly client: HttpClient) {}

  /** Register a new tool. */
  async create(params: ToolCreateParams): Promise<Tool> {
    return this.client.request<Tool>('POST', '/tools', { body: params });
  }

  /** List available tools. */
  async list(
    params?: PaginationParams & { include_public?: boolean },
  ): Promise<PaginatedResponse<Tool>> {
    return this.client.request<PaginatedResponse<Tool>>('GET', '/tools', {
      query: params as Record<string, string | number | boolean | undefined>,
    });
  }
}

// ─── Resource: Usage ──────────────────────────────────────

class UsageResource {
  constructor(private readonly client: HttpClient) {}

  /** Get usage summary for a date range. */
  async get(params: UsageParams): Promise<Usage> {
    return this.client.request<Usage>('GET', '/usage', { query: params });
  }

  /** Get usage breakdown by agent, model, or day. */
  async breakdown(params: UsageBreakdownParams): Promise<UsageBreakdown> {
    return this.client.request<UsageBreakdown>('GET', '/usage/breakdown', {
      query: params as Record<string, string | number | boolean | undefined>,
    });
  }
}

// ─── Main Client ──────────────────────────────────────────

export default class Kairox {
  readonly agents: AgentsResource;
  readonly sessions: SessionsResource;
  readonly memory: MemoryResource;
  readonly tools: ToolsResource;
  readonly usage: UsageResource;

  constructor(options: KairoxOptions) {
    const client = new HttpClient(options);
    this.agents = new AgentsResource(client);
    this.sessions = new SessionsResource(client);
    this.memory = new MemoryResource(client);
    this.tools = new ToolsResource(client);
    this.usage = new UsageResource(client);
  }
}

// Re-export types and errors
export type * from './types';
export { KairoxError, APIError, AuthenticationError, RateLimitError, NotFoundError } from './client';
