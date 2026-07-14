import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { formatDistanceToNow, format, parseISO, isValid } from "date-fns";

// ─── Class Name Utility ───────────────────────────────────────────────────────

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

// ─── Date Formatting ──────────────────────────────────────────────────────────

export function formatDate(
  dateString: string | null | undefined,
  formatStr = "MMM d, yyyy HH:mm"
): string {
  if (!dateString) return "—";
  try {
    const date = parseISO(dateString);
    if (!isValid(date)) return "Invalid date";
    return format(date, formatStr);
  } catch {
    return "Invalid date";
  }
}

export function formatRelativeTime(
  dateString: string | null | undefined
): string {
  if (!dateString) return "—";
  try {
    const date = parseISO(dateString);
    if (!isValid(date)) return "Invalid date";
    return formatDistanceToNow(date, { addSuffix: true });
  } catch {
    return "Invalid date";
  }
}

export function formatShortDate(dateString: string | null | undefined): string {
  return formatDate(dateString, "MMM d");
}

export function formatDuration(ms: number | null | undefined): string {
  if (ms == null) return "—";
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes}m ${seconds}s`;
}

// ─── String Utilities ─────────────────────────────────────────────────────────

export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return `${str.slice(0, maxLength)}…`;
}

export function capitalize(str: string): string {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

export function slugify(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

// ─── Number Formatting ────────────────────────────────────────────────────────

export function formatNumber(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toString();
}

export function formatTokens(tokens: number | null | undefined): string {
  if (tokens == null) return "—";
  return formatNumber(tokens);
}

// ─── Color Utilities ──────────────────────────────────────────────────────────

const GRADIENT_COLORS = [
  "from-violet-500 to-purple-700",
  "from-cyan-500 to-blue-700",
  "from-emerald-500 to-teal-700",
  "from-rose-500 to-pink-700",
  "from-amber-500 to-orange-700",
  "from-indigo-500 to-blue-700",
  "from-fuchsia-500 to-pink-700",
  "from-sky-500 to-cyan-700",
];

export function getAgentGradient(name: string): string {
  const index = name.charCodeAt(0) % GRADIENT_COLORS.length;
  return GRADIENT_COLORS[index] ?? GRADIENT_COLORS[0] ?? "from-violet-500 to-purple-700";
}

export function getStatusColor(status: string): string {
  const map: Record<string, string> = {
    active: "text-success",
    inactive: "text-text-muted",
    archived: "text-text-muted",
    running: "text-accent",
    completed: "text-success",
    failed: "text-error",
    pending: "text-warning",
    cancelled: "text-text-muted",
  };
  return map[status.toLowerCase()] ?? "text-text-muted";
}

// ─── Misc Utilities ───────────────────────────────────────────────────────────

export function generateId(): string {
  return Math.random().toString(36).substring(2, 9);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isServer(): boolean {
  return typeof window === "undefined";
}

export function safeJsonParse<T>(str: string, fallback: T): T {
  try {
    return JSON.parse(str) as T;
  } catch {
    return fallback;
  }
}

export function copyToClipboard(text: string): Promise<void> {
  if (navigator.clipboard) {
    return navigator.clipboard.writeText(text);
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
  return Promise.resolve();
}
