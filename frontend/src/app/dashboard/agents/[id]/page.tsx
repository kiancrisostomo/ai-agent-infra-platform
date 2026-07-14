"use client";

import * as React from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Cpu, Play, Settings, ShieldAlert, History, BrainCircuit } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { getAgent, runAgent, listAgentRuns } from "@/lib/api/agents";
import { streamRun } from "@/lib/api/runs";
import { getToken } from "@/lib/api/client";
import { RunStream } from "@/components/runs/RunStream";
import { MemoryExplorer } from "@/components/memory/MemoryExplorer";
import type { Agent, AgentRun } from "@/types";

export default function AgentDetailPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const agentId = params.id as string;

  const [agent, setAgent] = React.useState<Agent | null>(null);
  const [runs, setRuns] = React.useState<AgentRun[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Run trigger state
  const [inputMessage, setInputMessage] = React.useState("");
  const [isStreaming, setIsStreaming] = React.useState(false);
  const [streamLogs, setStreamLogs] = React.useState("");
  const [streamStatus, setStreamStatus] = React.useState("idle");

  const [activeTab, setActiveTab] = React.useState<"console" | "memory" | "runs">("console");

  const loadAgentDetails = React.useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [agentRes, runsRes] = await Promise.all([
        getAgent(agentId),
        listAgentRuns(agentId, 1),
      ]);
      setAgent(agentRes);
      setRuns(runsRes.items);
    } catch (err: any) {
      setError(err.message || "Failed to load agent configuration.");
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  React.useEffect(() => {
    loadAgentDetails();
  }, [loadAgentDetails]);

  // Handle run triggering
  const handleTriggerRun = async () => {
    if (!inputMessage.trim() || !agent) return;

    try {
      setIsStreaming(true);
      setStreamLogs(`[SYSTEM] Dispatching task to ${agent.name} (${agent.model})...\n`);
      setStreamStatus("initializing");

      // Post execution request
      const runRes = await runAgent(agent.id, inputMessage);
      const token = getToken() || "";

      setStreamLogs((prev) => prev + `[SYSTEM] Stream initialized. Run ID: ${runRes.run_id}\n\n`);

      // Connect EventSource SSE stream
      const cleanupStream = streamRun(runRes.run_id, token, {
        onStatus: (status) => {
          setStreamStatus(status);
        },
        onToken: (text) => {
          setStreamLogs((prev) => prev + text);
        },
        onToolCall: (data) => {
          try {
            const tool = JSON.parse(data);
            setStreamLogs((prev) => prev + `\n🔧 [TOOL CALL] invoking ${tool.name} with: ${tool.args}\n`);
          } catch {
            setStreamLogs((prev) => prev + `\n🔧 [TOOL CALL] invoking tool...\n`);
          }
        },
        onToolResult: (data) => {
          setStreamLogs((prev) => prev + `📥 [TOOL RESULT] -> ${data}\n\n`);
        },
        onDone: (output, tokenUsage) => {
          setStreamLogs((prev) => prev + `\n\n[SYSTEM] Run complete. Total prompt tokens: ${tokenUsage.prompt_tokens || 0}, completion tokens: ${tokenUsage.completion_tokens || 0}.\n`);
          setIsStreaming(false);
          setStreamStatus("done");
          setInputMessage("");
          // Reload runs history
          listAgentRuns(agent.id, 1).then((res) => setRuns(res.items));
        },
        onError: (msg) => {
          setStreamLogs((prev) => prev + `\n❌ [ERROR] ${msg}\n`);
          setIsStreaming(false);
          setStreamStatus("error");
        },
      });

      // Cleanup stream hook
      return () => cleanupStream();

    } catch (err: any) {
      setStreamLogs((prev) => prev + `\n❌ [TRIGGER FAILED] ${err.message || "Failed to trigger run."}\n`);
      setIsStreaming(false);
      setStreamStatus("failed");
    }
  };

  if (loading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Spinner size="md" />
      </div>
    );
  }

  if (error || !agent) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
        <ShieldAlert className="h-5 w-5 shrink-0" />
        <span>{error || "Agent configuration not found."}</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Agent Info Header Banner */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white/5 border border-white/5 p-6 rounded-xl">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400">
            <Cpu className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-3">
              {agent.name}
              <Badge variant="info" className="text-[10px]">{agent.model}</Badge>
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">{agent.description || "No description provided."}</p>
          </div>
        </div>
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Settings className="h-4 w-4" />}
          onClick={() => router.push(`/dashboard/agents/${agent.id}/edit`)}
        >
          Edit Agent
        </Button>
      </div>

      {/* Tabs Row */}
      <div className="flex border-b border-white/10 gap-6">
        <button
          onClick={() => setActiveTab("console")}
          className={`pb-3 text-sm font-bold uppercase tracking-wider transition-colors ${
            activeTab === "console" ? "text-violet-400 border-b-2 border-violet-500" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          Execution Console
        </button>
        <button
          onClick={() => setActiveTab("memory")}
          className={`pb-3 text-sm font-bold uppercase tracking-wider transition-colors ${
            activeTab === "memory" ? "text-violet-400 border-b-2 border-violet-500" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          Cognitive Memory
        </button>
        <button
          onClick={() => setActiveTab("runs")}
          className={`pb-3 text-sm font-bold uppercase tracking-wider transition-colors ${
            activeTab === "runs" ? "text-violet-400 border-b-2 border-violet-500" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          Run History
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === "console" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Action Trigger Inputs */}
          <div className="space-y-6">
            <Card className="border-white/5 bg-white/5 p-6 space-y-4">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">Trigger execution</h3>
              <Textarea
                placeholder="Type a goal or command prompt to run this agent... (e.g. Find the capital of France and write a python script to calculate the distance from Paris to London)"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                disabled={isStreaming}
                rows={5}
              />
              <Button
                onClick={handleTriggerRun}
                disabled={!inputMessage.trim() || isStreaming}
                className="w-full"
                leftIcon={<Play className="h-4 w-4 fill-current" />}
              >
                Execute Agent
              </Button>
            </Card>

            <Card className="border-white/5 bg-white/5 p-6">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4">Bound capabilities</h3>
              <div className="flex flex-wrap gap-2">
                {agent.tools.length === 0 ? (
                  <span className="text-xs text-slate-500">No tools configured.</span>
                ) : (
                  agent.tools.map((t) => (
                    <Badge key={t} variant="secondary" className="text-[10px]">
                      {t}
                    </Badge>
                  ))
                )}
              </div>
            </Card>
          </div>

          {/* Real-time Streaming console */}
          <div className="lg:col-span-2">
            <RunStream logs={streamLogs} isStreaming={isStreaming} status={streamStatus} />
          </div>
        </div>
      )}

      {activeTab === "memory" && (
        <MemoryExplorer agentId={agent.id} />
      )}

      {activeTab === "runs" && (
        <Card className="border-white/5 bg-white/5">
          <CardContent className="p-0">
            {runs.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-xs">
                No runs recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {runs.map((run) => (
                  <div key={run.id} className="p-5 flex items-center justify-between hover:bg-white/5 transition-colors">
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-white">{run.input}</h4>
                      <p className="text-[10px] text-slate-500">
                        Triggered {formatRelativeTime(run.created_at)}
                      </p>
                    </div>
                    <Badge variant={run.status === "completed" ? "success" : run.status === "failed" ? "error" : "warning"}>
                      {run.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
