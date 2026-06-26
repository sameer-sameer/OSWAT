"use client";

import { Badge } from "@/components/ui/badge";
import { CheckCircle2, AlertTriangle, AlertCircle, KeyRound } from "lucide-react";

export type Status = "operational" | "degraded" | "api_missing" | "error";

const COPY: Record<Status, { label: string; variant: any; Icon: any }> = {
  operational: { label: "OPERATIONAL", variant: "success",     Icon: CheckCircle2 },
  degraded:    { label: "DEGRADED",    variant: "warning",     Icon: AlertTriangle },
  api_missing: { label: "API MISSING", variant: "outline",     Icon: KeyRound },
  error:       { label: "ERROR",       variant: "destructive", Icon: AlertCircle },
};

/**
 * Reads a provider object of the canonical shape:
 *   { configured: boolean; warning?: string }
 * and produces a status badge. Returns `null` if no provider supplied.
 */
export function ProviderStatus({
  provider,
  warning,
  configured,
}: {
  provider?: string;
  warning?: string | null;
  configured?: boolean;
}) {
  let s: Status;
  if (configured === false) s = "api_missing";
  else if (warning) s = "error";
  else s = "operational";
  const { label, variant, Icon } = COPY[s];
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {provider && (
        <span className="text-[10px] font-mono text-muted-foreground">{provider}</span>
      )}
      <Badge variant={variant} className="text-[9px]">
        <Icon className="mr-1 h-2.5 w-2.5" /> {label}
      </Badge>
      {warning && (
        <span className="text-[10px] text-muted-foreground" title={warning}>
          · {warning.length > 60 ? warning.slice(0, 60) + "…" : warning}
        </span>
      )}
    </div>
  );
}

export function statusFor(configured?: boolean, warning?: string | null): Status {
  if (configured === false) return "api_missing";
  if (warning) return "error";
  return "operational";
}
