"use client";

import { motion } from "framer-motion";
import { LucideIcon, TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string | number;
  delta?: number;
  icon: LucideIcon;
  accent?: "blue" | "red" | "green" | "purple" | "yellow";
}

export function StatCard({ label, value, delta, icon: Icon, accent = "blue" }: StatCardProps) {
  const accents = {
    blue: "text-neon-blue bg-neon-blue/10 ring-neon-blue/30",
    red: "text-red-400 bg-red-500/10 ring-red-500/30",
    green: "text-green-400 bg-green-500/10 ring-green-500/30",
    purple: "text-purple-400 bg-purple-500/10 ring-purple-500/30",
    yellow: "text-yellow-400 bg-yellow-500/10 ring-yellow-500/30",
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass relative overflow-hidden rounded-xl p-5"
    >
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs uppercase tracking-wider text-muted-foreground">
            {label}
          </div>
          <div className="mt-2 text-3xl font-bold tracking-tight">{value}</div>
          {typeof delta === "number" && (
            <div className="mt-1 flex items-center gap-1 text-xs">
              {delta >= 0 ? (
                <TrendingUp className="h-3 w-3 text-green-400" />
              ) : (
                <TrendingDown className="h-3 w-3 text-red-400" />
              )}
              <span className={delta >= 0 ? "text-green-400" : "text-red-400"}>
                {delta >= 0 ? "+" : ""}
                {delta}%
              </span>
              <span className="text-muted-foreground">vs last week</span>
            </div>
          )}
        </div>
        <div
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-lg ring-1",
            accents[accent]
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </motion.div>
  );
}
