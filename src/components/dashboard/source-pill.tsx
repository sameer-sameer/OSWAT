"use client";

import { Badge } from "@/components/ui/badge";
import { Database } from "lucide-react";

export function SourcePill({ sources }: { sources: string[] }) {
  if (!sources || sources.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {sources.map((s) => (
        <Badge key={s} variant="outline" className="text-[10px] font-mono">
          <Database className="mr-1 h-2.5 w-2.5" /> {s}
        </Badge>
      ))}
    </div>
  );
}

export function Unavailable({ reason }: { reason?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-0.5 text-xs text-muted-foreground">
      <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/60" />
      Data unavailable{reason ? ` · ${reason}` : ""}
    </span>
  );
}
