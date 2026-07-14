"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Cpu, Save, ArrowLeft } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MODEL_OPTIONS, TOOL_OPTIONS } from "@/types";
import type { AgentCreate, AgentUpdate, Agent } from "@/types";

interface AgentFormProps {
  initialData?: Agent;
  onSubmit: (data: any) => Promise<void>;
  isLoading?: boolean;
}

export function AgentForm({ initialData, onSubmit, isLoading = false }: AgentFormProps) {
  const router = useRouter();

  const [name, setName] = React.useState(initialData?.name || "");
  const [description, setDescription] = React.useState(initialData?.description || "");
  const [systemPrompt, setSystemPrompt] = React.useState(
    initialData?.system_prompt || "You are a helpful AI assistant."
  );
  const [model, setModel] = React.useState(initialData?.model || "gpt-4o");
  const [selectedTools, setSelectedTools] = React.useState<string[]>(
    initialData?.tools || []
  );

  const modelDropdownOptions = MODEL_OPTIONS.map((opt) => ({
    value: opt.id,
    label: `${opt.name} (${opt.provider})`,
  }));

  const handleToolToggle = (toolId: string) => {
    setSelectedTools((prev) =>
      prev.includes(toolId) ? prev.filter((id) => id !== toolId) : [...prev, toolId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const payload = {
      name,
      description: description || undefined,
      system_prompt: systemPrompt,
      model,
      tools: selectedTools,
    };
    onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between gap-4">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-slate-400 gap-1.5"
          onClick={() => router.back()}
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        <Button type="submit" isLoading={isLoading} className="gap-2">
          <Save className="h-4 w-4" /> Save Configuration
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Main configuration fields */}
        <div className="md:col-span-2 space-y-6">
          <Card className="border-white/5 bg-white/5 p-6 space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Basic configuration</h3>
            <Input
              label="Agent Name"
              placeholder="e.g. Code Reviewer, Sales Assistant"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Textarea
              label="Description"
              placeholder="Brief description of what the agent does..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </Card>

          <Card className="border-white/5 bg-white/5 p-6">
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">System Instructions</h3>
              <Textarea
                label="System Prompt"
                placeholder="Give the agent instructions on how to behave, respond, and use tools..."
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                rows={8}
                required
              />
            </div>
          </Card>
        </div>

        {/* Model and Tool panel */}
        <div className="space-y-6">
          <Card className="border-white/5 bg-white/5 p-6 space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Cognitive Engine</h3>
            <Select
              label="LLM Model"
              options={modelDropdownOptions}
              value={model}
              onChange={(e) => setModel(e.target.value)}
            />
          </Card>

          <Card className="border-white/5 bg-white/5 p-6 space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Capability Tools</h3>
            <div className="space-y-3">
              {TOOL_OPTIONS.map((tool) => {
                const isSelected = selectedTools.includes(tool.id);
                return (
                  <div
                    key={tool.id}
                    onClick={() => handleToolToggle(tool.id)}
                    className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-all duration-200 ${
                      isSelected
                        ? "border-violet-500/50 bg-violet-600/10 text-slate-100"
                        : "border-white/5 bg-white/5 hover:bg-white/10 text-slate-400"
                    }`}
                  >
                    <div className="flex h-5 items-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}} // toggling handled by div click
                        className="rounded border-white/10 bg-transparent text-violet-600 focus:ring-violet-500"
                      />
                    </div>
                    <div className="grid gap-0.5 leading-none">
                      <span className="text-xs font-semibold text-white">{tool.name}</span>
                      <p className="text-[10px] text-slate-500">{tool.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </form>
  );
}
