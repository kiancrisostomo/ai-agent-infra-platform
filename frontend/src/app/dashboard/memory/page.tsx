"use client";

import * as React from "react";
import { BrainCircuit, Search, Database } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { listAgents } from "@/lib/api/agents";
import { MemoryExplorer } from "@/components/memory/MemoryExplorer";
import type { Agent } from "@/types";
import { Spinner } from "@/components/ui/spinner";
import { Select } from "@/components/ui/select";

export default function MemoryPage() {
  const [agents, setAgents] = React.useState<Agent[]>([]);
  const [selectedAgentId, setSelectedAgentId] = React.useState<string>("");
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    async function loadAgents() {
      try {
        const res = await listAgents(1, 100);
        setAgents(res.items);
        if (res.items.length > 0 && res.items[0]) {
          setSelectedAgentId(res.items[0].id);
        }
      } catch {} finally {
        setLoading(false);
      }
    }
    loadAgents();
  }, []);

  if (loading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Spinner size="md" />
      </div>
    );
  }

  const agentDropdownOptions = agents.map((a) => ({
    value: a.id,
    label: a.name,
  }));

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div>
        <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2.5">
          <BrainCircuit className="h-6 w-6 text-violet-400" />
          Cognitive Memory Explorer
        </h2>
        <p className="text-xs text-slate-400">
          Query facts, interaction histories, and procedural knowledge indexed in vector vector stores.
        </p>
      </div>

      {agents.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed border-white/10 rounded-xl p-8 bg-white/5">
          <Database className="h-12 w-12 text-slate-600 mb-4 animate-pulse" />
          <h3 className="text-sm font-bold text-white tracking-wide">No Agents Available</h3>
          <p className="text-xs text-slate-500 max-w-sm mt-1">
            Configure an agent first to unlock cognitive memory database tools.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Selector Card */}
          <Card className="border-white/5 bg-white/5 p-6 max-w-md">
            <Select
              label="Select Agent to Explore"
              options={agentDropdownOptions}
              value={selectedAgentId}
              onChange={(e) => setSelectedAgentId(e.target.value)}
            />
          </Card>

          {/* Memory Explorer Integration */}
          {selectedAgentId && (
            <MemoryExplorer key={selectedAgentId} agentId={selectedAgentId} />
          )}
        </div>
      )}
    </div>
  );
}
