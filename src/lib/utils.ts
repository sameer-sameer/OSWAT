import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: Date | string) {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function generateId() {
  return Math.random().toString(36).substring(2, 15);
}

export function getRiskLevel(score: number): {
  level: string;
  color: string;
  bg: string;
} {
  if (score >= 80) return { level: "Critical", color: "text-red-400", bg: "bg-red-500/20" };
  if (score >= 60) return { level: "High", color: "text-orange-400", bg: "bg-orange-500/20" };
  if (score >= 40) return { level: "Medium", color: "text-yellow-400", bg: "bg-yellow-500/20" };
  if (score >= 20) return { level: "Low", color: "text-blue-400", bg: "bg-blue-500/20" };
  return { level: "Minimal", color: "text-green-400", bg: "bg-green-500/20" };
}

export function truncate(str: string, length = 40) {
  if (!str) return "";
  return str.length > length ? str.slice(0, length) + "..." : str;
}
