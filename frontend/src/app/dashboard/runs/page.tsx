"use client";

import * as React from "react";
import { History, Search, RefreshCw, AlertCircle } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { listRuns } from "@/lib/api/runs";
import type { AgentRun } from "@/types";
import { Spinner } from "@/components/ui/spinner";
import { RunStatusBadge } from "@/components/runs/RunStatusBadge";
import { formatRelativeTime } from "@/lib/utils";

export default function RunsPage() {
  const [runs, setRuns] = React.useState<AgentRun[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState("");

  const loadRuns = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await listRuns(1, 100);
      setRuns(res.items);
    } catch (err: any) {
      setError(err.message || "Failed to load execution runs history.");
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    loadRuns();
  }, []);

  // Filter runs by input search
  const filteredRuns = runs.filter((run) =>
    run.input.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">Execution Runs</h2>
          <p className="text-xs text-slate-400">Review past agent operations, tokens usage, and outcomes.</p>
        </div>
        <Button variant="secondary" size="sm" leftIcon={<RefreshCw className="h-4 w-4" />} onClick={loadRuns}>
          Reload Logs
        </Button>
      </div>

      {/* Search Input */}
      <div className="relative w-full">
        <Input
          placeholder="Filter runs history by input instruction..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Search className="h-4 w-4 text-slate-500" />
        </div>
      </div>

      {/* Results grid/table */}
      {loading ? (
        <div className="flex h-[40vh] items-center justify-center">
          <Spinner size="md" />
        </div>
      ) : error ? (
        <div className="flex items-center gap-3 rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : filteredRuns.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed border-white/10 rounded-xl p-8 bg-white/5">
          <History className="h-12 w-12 text-slate-600 mb-4 animate-pulse" />
          <h3 className="text-sm font-bold text-white tracking-wide">No runs recorded</h3>
          <p className="text-xs text-slate-500 max-w-sm mt-1">
            As you trigger agent tasks from the studio consoles, run logs will register here.
          </p>
        </div>
      ) : (
        <Card className="border-white/5 bg-white/5 overflow-hidden">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs md:text-sm text-slate-300">
                <thead className="bg-white/5 text-slate-400 font-bold uppercase tracking-wider text-[10px] border-b border-white/10">
                  <tr>
                    <th className="p-4">Input Prompt</th>
                    <th className="p-4">Run Status</th>
                    <th className="p-4">Duration</th>
                    <th className="p-4">Started At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredRuns.map((run) => (
                    <tr key={run.id} className="hover:bg-white/5 transition-colors">
                      <td className="p-4 font-semibold text-white max-w-xs md:max-w-md truncate">
                        {run.input}
                      </td>
                      <td className="p-4">
                        <RunStatusBadge status={run.status} />
                      </td>
                      <td className="p-4 text-slate-400 font-mono">
                        {run.duration_ms ? `${(run.duration_ms / 1000).toFixed(1)}s` : "—"}
                      </td>
                      <td className="p-4 text-slate-400">
                        {formatRelativeTime(run.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
