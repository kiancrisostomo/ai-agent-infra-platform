import { apiFetch } from "./client";
import type { AgentRun, PaginatedResponse } from "@/types";

export async function getRun(runId: string): Promise<AgentRun> {
  return apiFetch<AgentRun>(`/api/v1/runs/${runId}`);
}

export async function listRuns(page = 1, pageSize = 20): Promise<PaginatedResponse<AgentRun>> {
  return apiFetch<PaginatedResponse<AgentRun>>(
    `/api/v1/runs?page=${page}&page_size=${pageSize}`,
  );
}

/**
 * Opens an SSE connection for a run's live stream.
 * Returns an EventSource you must close when done.
 */
export function streamRun(
  runId: string,
  token: string,
  handlers: {
    onToken?: (text: string) => void;
    onToolCall?: (data: string) => void;
    onToolResult?: (data: string) => void;
    onStatus?: (status: string) => void;
    onDone?: (output: string, tokenUsage: Record<string, number>) => void;
    onError?: (msg: string) => void;
  },
): () => void {
  const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
  const url = `${API_BASE}/api/v1/runs/${runId}/stream?token=${encodeURIComponent(token)}`;
  const es = new EventSource(url);

  es.onmessage = (ev) => {
    try {
      const event = JSON.parse(ev.data) as {
        event: string;
        data: string;
        run_id: string;
        timestamp: string;
      };

      switch (event.event) {
        case "token":
          handlers.onToken?.(event.data);
          break;
        case "tool_call":
          handlers.onToolCall?.(event.data);
          break;
        case "tool_result":
          handlers.onToolResult?.(event.data);
          break;
        case "status":
          handlers.onStatus?.(event.data);
          break;
        case "done": {
          const parsed = JSON.parse(event.data) as {
            output: string;
            token_usage: Record<string, number>;
          };
          handlers.onDone?.(parsed.output, parsed.token_usage);
          es.close();
          break;
        }
        case "error":
          handlers.onError?.(event.data);
          es.close();
          break;
        case "stream_end":
          es.close();
          break;
      }
    } catch {
      // Ignore parse errors
    }
  };

  es.onerror = () => {
    handlers.onError?.("Stream connection lost.");
    es.close();
  };

  // Return a cleanup function
  return () => es.close();
}
