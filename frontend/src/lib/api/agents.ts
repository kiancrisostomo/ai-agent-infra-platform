import { apiFetch } from "./client";
import type { Agent, AgentCreate, AgentUpdate, PaginatedResponse } from "@/types";

export async function listAgents(page = 1, pageSize = 20): Promise<PaginatedResponse<Agent>> {
  return apiFetch<PaginatedResponse<Agent>>(
    `/api/v1/agents?page=${page}&page_size=${pageSize}`,
  );
}

export async function getAgent(id: string): Promise<Agent> {
  return apiFetch<Agent>(`/api/v1/agents/${id}`);
}

export async function createAgent(payload: AgentCreate): Promise<Agent> {
  return apiFetch<Agent>("/api/v1/agents", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateAgent(id: string, payload: AgentUpdate): Promise<Agent> {
  return apiFetch<Agent>(`/api/v1/agents/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteAgent(id: string): Promise<void> {
  return apiFetch<void>(`/api/v1/agents/${id}`, { method: "DELETE" });
}

export async function runAgent(
  agentId: string,
  input: string,
): Promise<{ run_id: string; status: string; stream_url: string }> {
  return apiFetch(`/api/v1/agents/${agentId}/run`, {
    method: "POST",
    body: JSON.stringify({ input }),
  });
}

export async function listAgentRuns(agentId: string, page = 1) {
  return apiFetch(`/api/v1/agents/${agentId}/runs?page=${page}&page_size=20`);
}
