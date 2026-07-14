import { apiFetch } from "./client";
import type { MemoryEntry, PaginatedResponse } from "@/types";

export async function listMemories(
  agentId: string,
  page = 1,
): Promise<PaginatedResponse<MemoryEntry>> {
  return apiFetch<PaginatedResponse<MemoryEntry>>(
    `/api/v1/memory?agent_id=${agentId}&page=${page}&page_size=20`,
  );
}

export async function searchMemory(
  agentId: string,
  query: string,
  limit = 10,
): Promise<MemoryEntry[]> {
  return apiFetch<MemoryEntry[]>("/api/v1/memory/search", {
    method: "POST",
    body: JSON.stringify({ agent_id: agentId, query, limit }),
  });
}

export async function storeMemory(payload: {
  agent_id: string;
  content: string;
  type: string;
  metadata?: Record<string, unknown>;
}): Promise<MemoryEntry> {
  return apiFetch<MemoryEntry>("/api/v1/memory", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteMemory(memoryId: string): Promise<void> {
  return apiFetch<void>(`/api/v1/memory/${memoryId}`, { method: "DELETE" });
}
