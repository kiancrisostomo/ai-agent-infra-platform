"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { createAgent } from "@/lib/api/agents";
import { AgentForm } from "@/components/agents/AgentForm";
import type { AgentCreate } from "@/types";

export default function NewAgentPage() {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (payload: AgentCreate) => {
    try {
      setLoading(true);
      setError(null);
      const res = await createAgent(payload);
      router.push(`/dashboard/agents/${res.id}`);
    } catch (err: any) {
      setError(err.message || "Failed to create agent.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-white">Create Cognitive Agent</h2>
        <p className="text-xs text-slate-400">Configure LLM characteristics and bind capability tools.</p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          {error}
        </div>
      )}

      <AgentForm onSubmit={handleSubmit} isLoading={loading} />
    </div>
  );
}
