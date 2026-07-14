"use client";

import { BrainCircuit, Trash2, Calendar, ShieldAlert } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { MemoryEntry } from "@/types";
import { formatRelativeTime } from "@/lib/utils";

interface MemoryCardProps {
  memory: MemoryEntry;
  onDelete?: (id: string) => void;
}

export function MemoryCard({ memory, onDelete }: MemoryCardProps) {
  const getMemoryTypeVariant = (type: string) => {
    switch (type.toLowerCase()) {
      case "semantic":
        return "info";
      case "procedural":
        return "warning";
      case "episodic":
      default:
        return "default";
    }
  };

  return (
    <Card className="border border-white/5 bg-white/5 hover:border-violet-500/20 transition-all duration-300">
      <CardHeader className="flex flex-row items-center justify-between p-4 pb-2 border-b border-white/5">
        <div className="flex items-center gap-2">
          <BrainCircuit className="h-4 w-4 text-violet-400" />
          <Badge variant={getMemoryTypeVariant(memory.type)} className="text-[9px] tracking-wider">
            {memory.type}
          </Badge>
        </div>
        {onDelete && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onDelete(memory.id)}
            className="h-7 w-7 text-slate-500 hover:text-red-400 hover:bg-red-500/10"
            title="Delete Memory"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        )}
      </CardHeader>

      <CardContent className="p-4 text-slate-200 text-xs md:text-sm leading-relaxed">
        <p className="whitespace-pre-line break-words">{memory.content}</p>
        <div className="flex items-center gap-1 mt-4 text-[10px] text-slate-500">
          <Calendar className="h-3 w-3" />
          <span>Recorded: {formatRelativeTime(memory.created_at)}</span>
        </div>
      </CardContent>
    </Card>
  );
}
