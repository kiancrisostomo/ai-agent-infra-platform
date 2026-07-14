"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { getAgent, updateAgent } from "@/lib/api/agents";
import { AgentForm } from "@/components/agents/AgentForm";
import type { Agent, AgentUpdate } from "@/types";
import { Spinner } from "@/components/ui/spinner";

export default function EditAgentPage() {
  const params = useParams();
  const router = useRouter();
  const agentId = params.id as string;

  const [agent, setAgent] = React.useState<Agent | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [updating, setUpdating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    async function loadAgent() {
      try {
        const res = await getAgent(agentId);
        setAgent(res);
      } catch (err: any) {
        setError(err.message || "Failed to load agent configuration.");
      } finally {
        setLoading(false);
      }
    }
    loadAgent();
  }, [agentId]);

  const handleSubmit = async (payload: AgentUpdate) => {
    try {
      setUpdating(true);
      setError(null);
      await updateAgent(agentId, payload);
      router.push(`/dashboard/agents/${agentId}`);
    } catch (err: any) {
      setError(err.message || "Failed to update agent.");
    } finally {
      setUpdating(false);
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
      <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
        {error || "Agent configuration not found."}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-white">Edit Cognitive Agent</h2>
        <p className="text-xs text-slate-400">Modify system instructions, model features, and active tools.</p>
      </div>

      <AgentForm initialData={agent} onSubmit={handleSubmit} isLoading={updating} />
    </div>
  );
}
