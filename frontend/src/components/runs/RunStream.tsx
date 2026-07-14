"use client";

import * as React from "react";
import { Terminal, Copy, Check, Loader2, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface RunStreamProps {
  logs: string;
  isStreaming: boolean;
  status?: string;
  className?: string;
}

export function RunStream({ logs, isStreaming, status = "idle", className }: RunStreamProps) {
  const terminalEndRef = React.useRef<HTMLDivElement>(null);
  const [copied, setCopied] = React.useState(false);

  // Auto-scroll logs container to bottom as content updates
  React.useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(logs);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <Card className={cn("flex flex-col border border-white/10 bg-[#08080C] shadow-2xl overflow-hidden rounded-xl", className)}>
      {/* Terminal Toolbar */}
      <div className="flex items-center justify-between bg-[#12121A] px-4 py-2 border-b border-white/5">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-violet-400" />
          <span className="text-xs font-bold text-slate-300 font-mono select-none">Execution Console</span>
          {isStreaming && (
            <span className="flex items-center gap-1.5 ml-2">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-ping" />
              <span className="text-[10px] text-cyan-400 font-mono uppercase tracking-wider">{status}</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {logs && (
            <Button variant="ghost" size="icon" onClick={handleCopy} className="h-7 w-7">
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-slate-400" />}
            </Button>
          )}
        </div>
      </div>

      {/* Terminal Area */}
      <div className="flex-1 p-5 min-h-[300px] max-h-[500px] overflow-y-auto font-mono text-xs md:text-sm text-cyan-400 bg-[#08080C] leading-relaxed selection:bg-violet-500/30 selection:text-white">
        {logs ? (
          <div className="whitespace-pre-wrap">
            {logs}
            {isStreaming && <span className="inline-block w-1.5 h-4 ml-0.5 bg-cyan-400 animate-pulse" />}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full min-h-[250px] text-slate-500 gap-2">
            <Play className="h-6 w-6 stroke-1 text-slate-600 animate-pulse" />
            <p className="text-xs">Awaiting agent execution input...</p>
          </div>
        )}
        <div ref={terminalEndRef} />
      </div>
    </Card>
  );
}
