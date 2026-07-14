"use client";

import Link from "next/link";
import { Cpu, Terminal, Shield, ExternalLink, Play } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Agent } from "@/types";
import { getAgentGradient } from "@/lib/utils";

interface AgentCardProps {
  agent: Agent;
}

export function AgentCard({ agent }: AgentCardProps) {
  const isClaude = agent.model.toLowerCase().includes("claude");

  return (
    <Card hoverEffect className="flex flex-col h-full overflow-hidden border border-white/5 bg-white/5 hover:border-violet-500/30">
      {/* Decorative gradient header banner */}
      <div className={`h-1.5 w-full bg-gradient-to-r ${getAgentGradient(agent.name)}`} />

      <CardHeader className="flex-1 p-5 pb-3">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 border border-violet-500/20 text-violet-400">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-bold text-white hover:text-violet-400 transition-colors">
                <Link href={`/dashboard/agents/${agent.id}`}>{agent.name}</Link>
              </CardTitle>
              <CardDescription className="text-xs text-slate-400 mt-0.5 line-clamp-2">
                {agent.description || "No description provided."}
              </CardDescription>
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="px-5 py-0 flex flex-wrap gap-2">
        <Badge variant={isClaude ? "info" : "default"} className="text-[10px] tracking-wider font-semibold">
          {agent.model}
        </Badge>
        {agent.tools.map((tool) => (
          <Badge key={tool} variant="secondary" className="text-[10px] tracking-wider font-medium lowercase">
            {tool}
          </Badge>
        ))}
      </CardContent>

      <CardFooter className="p-5 pt-3 flex items-center justify-between border-t border-white/5 mt-4">
        <span className="text-[11px] text-slate-500">
          Created: {new Date(agent.created_at).toLocaleDateString()}
        </span>
        <div className="flex items-center gap-2">
          <Link href={`/dashboard/agents/${agent.id}`}>
            <Button variant="ghost" size="sm" className="h-8 text-xs font-semibold gap-1.5">
              Configure <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </Link>
          <Link href={`/dashboard/agents/${agent.id}?run=true`}>
            <Button size="sm" className="h-8 text-xs font-semibold gap-1.5 px-3">
              Run <Play className="h-3 w-3 fill-current" />
            </Button>
          </Link>
        </div>
      </CardFooter>
    </Card>
  );
}
