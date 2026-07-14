"use client";

import * as React from "react";
import Link from "next/link";
import { Cpu, History, BrainCircuit, Plus, ExternalLink, Activity } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/lib/stores/auth";
import { listAgents } from "@/lib/api/agents";
import { listRuns } from "@/lib/api/runs";
import type { Agent, AgentRun } from "@/types";
import { Spinner } from "@/components/ui/spinner";
import { RunStatusBadge } from "@/components/runs/RunStatusBadge";
import { formatRelativeTime } from "@/lib/utils";

export default function DashboardPage() {
  const { user } = useAuthStore();
  const [agents, setAgents] = React.useState<Agent[]>([]);
  const [runs, setRuns] = React.useState<AgentRun[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    async function loadData() {
      try {
        const [agentsRes, runsRes] = await Promise.all([
          listAgents(1, 4),
          listRuns(1, 5),
        ]);
        setAgents(agentsRes.items);
        setRuns(runsRes.items);
      } catch {} finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  if (loading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Spinner size="md" />
      </div>
    );
  }

  // Aggregate metrics
  const totalAgents = agents.length;
  const totalRuns = runs.length;

  return (
    <div className="space-y-8">
      {/* Greeting Banner */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">
            Welcome back, {user?.full_name || "Developer"}
          </h2>
          <p className="text-slate-400 text-xs md:text-sm">
            Monitor and coordinate your autonomous agents across the global grid.
          </p>
        </div>
        <Link href="/dashboard/agents/new">
          <Button leftIcon={<Plus className="h-4 w-4" />}>Create Agent</Button>
        </Link>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <Card className="p-6 border-white/5 bg-white/5 flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Agents Configured</span>
            <h3 className="text-3xl font-extrabold text-white mt-1">{totalAgents}</h3>
          </div>
          <div className="h-12 w-12 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400">
            <Cpu className="h-6 w-6" />
          </div>
        </Card>

        <Card className="p-6 border-white/5 bg-white/5 flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Execution Runs</span>
            <h3 className="text-3xl font-extrabold text-white mt-1">{totalRuns}</h3>
          </div>
          <div className="h-12 w-12 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
            <History className="h-6 w-6" />
          </div>
        </Card>

        <Card className="p-6 border-white/5 bg-white/5 flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Synaptic Memory</span>
            <h3 className="text-3xl font-extrabold text-white mt-1">Active</h3>
          </div>
          <div className="h-12 w-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <BrainCircuit className="h-6 w-6" />
          </div>
        </Card>
      </div>

      {/* Detailed overview layout splits */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Recent Agents */}
        <Card className="border-white/5 bg-white/5">
          <CardHeader className="flex flex-row items-center justify-between border-b border-white/5 p-5">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-300">Agents Index</CardTitle>
            <Link href="/dashboard/agents" className="text-xs text-violet-400 hover:underline flex items-center gap-1">
              View all <ExternalLink className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {agents.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-xs">
                No agents configured yet.
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {agents.map((agent) => (
                  <div key={agent.id} className="flex items-center justify-between p-4 hover:bg-white/5 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-lg bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400 text-xs font-bold">
                        {agent.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <Link href={`/dashboard/agents/${agent.id}`} className="text-sm font-bold text-white hover:text-violet-400">
                          {agent.name}
                        </Link>
                        <p className="text-[10px] text-slate-500">{agent.model}</p>
                      </div>
                    </div>
                    <Link href={`/dashboard/agents/${agent.id}`}>
                      <Button variant="ghost" size="sm" className="h-8 text-[11px] font-semibold">
                        Configure
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Activity / Runs */}
        <Card className="border-white/5 bg-white/5">
          <CardHeader className="flex flex-row items-center justify-between border-b border-white/5 p-5">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-300">Recent Executions</CardTitle>
            <Link href="/dashboard/runs" className="text-xs text-cyan-400 hover:underline flex items-center gap-1">
              View history <ExternalLink className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {runs.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-xs">
                No runs recorded yet. Run an agent to see history.
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {runs.map((run) => (
                  <div key={run.id} className="flex items-center justify-between p-4 hover:bg-white/5 transition-colors">
                    <div className="flex flex-col gap-1 max-w-[70%]">
                      <span className="text-xs font-bold text-white truncate">{run.input}</span>
                      <span className="text-[10px] text-slate-500">
                        Triggered {formatRelativeTime(run.created_at)}
                      </span>
                    </div>
                    <RunStatusBadge status={run.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
