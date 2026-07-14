"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { Cpu, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Header() {
  const pathname = usePathname();

  // Simple title generator based on route segments
  const getPageTitle = () => {
    if (pathname.includes("/agents/new")) return "Create Agent";
    if (pathname.includes("/agents/") && pathname.includes("/edit")) return "Edit Agent";
    if (pathname.includes("/agents/")) return "Agent Studio";
    if (pathname.startsWith("/dashboard/agents")) return "Agents";
    if (pathname.startsWith("/dashboard/runs")) return "Execution Runs";
    if (pathname.startsWith("/dashboard/memory")) return "Memory Explorer";
    if (pathname.startsWith("/dashboard/settings")) return "Settings";
    return "Dashboard overview";
  };

  return (
    <header className="fixed top-0 right-0 left-64 z-10 flex h-16 items-center justify-between border-b border-white/5 bg-[#0A0A0F]/80 px-8 backdrop-blur-md">
      {/* Title / Breadcrumb */}
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-white">{getPageTitle()}</h1>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-4">
        {!pathname.includes("/agents/new") && (
          <Link href="/dashboard/agents/new">
            <Button size="sm" className="h-8.5" leftIcon={<Plus className="h-4 w-4" />}>
              New Agent
            </Button>
          </Link>
        )}
      </div>
    </header>
  );
}
