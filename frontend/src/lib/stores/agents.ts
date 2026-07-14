"use client";

import { create } from "zustand";
import type { Agent, AgentRun } from "@/types";

interface AgentsState {
  agents: Agent[];
  selectedAgent: Agent | null;
  activeRun: AgentRun | null;
  streamOutput: string;
  isStreaming: boolean;

  setAgents: (agents: Agent[]) => void;
  addAgent: (agent: Agent) => void;
  updateAgent: (id: string, updates: Partial<Agent>) => void;
  removeAgent: (id: string) => void;
  setSelectedAgent: (agent: Agent | null) => void;
  setActiveRun: (run: AgentRun | null) => void;
  appendStreamOutput: (chunk: string) => void;
  resetStream: () => void;
  setIsStreaming: (v: boolean) => void;
}

export const useAgentsStore = create<AgentsState>()((set) => ({
  agents: [],
  selectedAgent: null,
  activeRun: null,
  streamOutput: "",
  isStreaming: false,

  setAgents: (agents) => set({ agents }),

  addAgent: (agent) =>
    set((state) => ({ agents: [agent, ...state.agents] })),

  updateAgent: (id, updates) =>
    set((state) => ({
      agents: state.agents.map((a) => (a.id === id ? { ...a, ...updates } : a)),
      selectedAgent:
        state.selectedAgent?.id === id
          ? { ...state.selectedAgent, ...updates }
          : state.selectedAgent,
    })),

  removeAgent: (id) =>
    set((state) => ({
      agents: state.agents.filter((a) => a.id !== id),
      selectedAgent: state.selectedAgent?.id === id ? null : state.selectedAgent,
    })),

  setSelectedAgent: (agent) => set({ selectedAgent: agent }),
  setActiveRun: (run) => set({ activeRun: run }),

  appendStreamOutput: (chunk) =>
    set((state) => ({ streamOutput: state.streamOutput + chunk })),

  resetStream: () => set({ streamOutput: "", isStreaming: false, activeRun: null }),

  setIsStreaming: (v) => set({ isStreaming: v }),
}));
