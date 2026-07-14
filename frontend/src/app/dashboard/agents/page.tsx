"use client";

import * as React from "react";
import Link from "next/link";
import { Cpu, Plus, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AgentCard } from "@/components/agents/AgentCard";
import { listAgents } from "@/lib/api/agents";
import type { Agent } from "@/types";
import { Spinner } from "@/components/ui/spinner";

export default function AgentsPage() {
  const [agents, setAgents] = React.useState<Agent[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    async function loadAgents() {
      try {
        setError(null);
        const res = await listAgents(1, 100);
        setAgents(res.items);
      } catch (err: any) {
        setError(err.message || "Failed to load agents database.");
      } finally {
        setLoading(false);
      }
    }
    loadAgents();
  }, []);

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">Cognitive Agents</h2>
          <p className="text-xs text-slate-400">Configure system instructions and LLM properties for specialized task execution.</p>
        </div>
        <Link href="/dashboard/agents/new">
          <Button leftIcon={<Plus className="h-4 w-4" />}>New Agent</Button>
        </Link>
      </div>

      {/* Render states */}
      {loading ? (
        <div className="flex h-[40vh] items-center justify-center">
          <Spinner size="md" />
        </div>
      ) : error ? (
        <div className="flex items-center gap-3 rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : agents.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed border-white/10 rounded-xl p-8 bg-white/5">
          <Cpu className="h-12 w-12 text-slate-600 mb-4 animate-pulse" />
          <h3 className="text-sm font-bold text-white tracking-wide">No Agents Configured</h3>
          <p className="text-xs text-slate-500 max-w-sm mt-1 mb-6">
            Begin by establishing your first cognitive assistant to start automating runs.
          </p>
          <Link href="/dashboard/agents/new">
            <Button leftIcon={<Plus className="h-4 w-4" />}>Configure first agent</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {agents.map((agent) => (
            <AgentCard key={agent.id} agent={agent} />
          ))}
        </div>
      )}
    </div>
  );
}
