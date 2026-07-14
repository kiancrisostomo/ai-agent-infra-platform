import * as React from "react";
import { cn } from "@/lib/utils";

type BadgeVariant = "default" | "success" | "error" | "warning" | "info" | "secondary";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variantClasses: Record<BadgeVariant, string> = {
  default: "bg-violet-500/15 text-violet-400 border border-violet-500/30",
  success: "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30",
  error: "bg-rose-500/15 text-rose-400 border border-rose-500/30",
  warning: "bg-amber-500/15 text-amber-400 border border-amber-500/30",
  info: "bg-cyan-500/15 text-cyan-400 border border-cyan-500/30",
  secondary: "bg-white/5 text-slate-300 border border-white/10",
};

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide transition-colors uppercase",
        variantClasses[variant],
        className
      )}
      {...props}
    />
  );
}
