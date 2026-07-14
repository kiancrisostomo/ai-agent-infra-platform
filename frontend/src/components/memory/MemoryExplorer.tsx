"use client";

import * as React from "react";
import { Search, BrainCircuit, AlertCircle, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { MemoryCard } from "./MemoryCard";
import { searchMemory, deleteMemory, listMemories } from "@/lib/api/memory";
import type { MemoryEntry } from "@/types";
import { Spinner } from "@/components/ui/spinner";

interface MemoryExplorerProps {
  agentId: string;
}

export function MemoryExplorer({ agentId }: MemoryExplorerProps) {
  const [memories, setMemories] = React.useState<MemoryEntry[]>([]);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [searching, setSearching] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Load all memories initially
  const loadAllMemories = React.useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await listMemories(agentId, 1);
      setMemories(res.items);
    } catch (err: any) {
      setError(err.message || "Failed to load agent memories.");
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  React.useEffect(() => {
    loadAllMemories();
  }, [loadAllMemories]);

  // Semantic Memory search
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      loadAllMemories();
      return;
    }

    try {
      setSearching(true);
      setError(null);
      const results = await searchMemory(agentId, searchQuery);
      setMemories(results);
    } catch (err: any) {
      setError(err.message || "Semantic search failed.");
    } finally {
      setSearching(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to permanently delete this memory entry?")) return;
    try {
      await deleteMemory(id);
      setMemories((prev) => prev.filter((m) => m.id !== id));
    } catch (err: any) {
      alert(err.message || "Failed to delete memory.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Search Bar */}
      <form onSubmit={handleSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Input
            placeholder="Type a semantic query to search agent memory... (e.g. capital of France)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-slate-500" />
          </div>
        </div>
        <Button type="submit" isLoading={searching} variant="primary">
          Search Memory
        </Button>
      </form>

      {/* States */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 gap-3">
          <Spinner size="md" />
          <span className="text-sm text-slate-400">Syncing cognitive registers...</span>
        </div>
      ) : error ? (
        <div className="flex items-center gap-3 rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : memories.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center border border-dashed border-white/10 rounded-xl p-8">
          <BrainCircuit className="h-10 w-10 text-slate-600 mb-3" />
          <h3 className="text-sm font-bold text-white tracking-wide">No memories indexed</h3>
          <p className="text-xs text-slate-500 max-w-sm mt-1">
            As this agent executes runs, key facts, instructions, and context will be semantically indexed here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {memories.map((memory) => (
            <MemoryCard key={memory.id} memory={memory} onDelete={handleDelete} />
          ))}
        </div>
      )}
    </div>
  );
}
