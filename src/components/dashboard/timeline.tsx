"use client";

import { Clock } from "lucide-react";

export interface TimelineEvent {
  when: string;     // ISO
  label: string;
  detail?: string;
  source: string;
}

export function Timeline({ events }: { events: TimelineEvent[] }) {
  if (events.length === 0) {
    return <div className="text-xs text-muted-foreground">No timeline events available.</div>;
  }
  const sorted = [...events].sort((a, b) => (a.when || "").localeCompare(b.when || ""));
  return (
    <ol className="relative ml-3 space-y-3 border-l border-white/10 pl-4">
      {sorted.map((e, i) => (
        <li key={i} className="relative">
          <span className="absolute -left-[1.4rem] top-1.5 h-2.5 w-2.5 rounded-full bg-neon-blue ring-2 ring-neon-blue/30" />
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <Clock className="h-3 w-3" /> {new Date(e.when).toLocaleString()}
          </div>
          <div className="text-sm font-medium">{e.label}</div>
          {e.detail && <div className="text-xs text-muted-foreground">{e.detail}</div>}
          <div className="text-[10px] text-muted-foreground">source: {e.source}</div>
        </li>
      ))}
    </ol>
  );
}
