"use client";

import { AlertCircle, Eye, Inbox, RefreshCcw, ShieldQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";

type Variant =
  | "no_data"           // request succeeded but the source returned nothing
  | "unavailable"       // the source itself errored / timed out
  | "verification"      // signal too weak to call it verified
  | "empty";            // user hasn't run anything yet

interface StateMessageProps {
  variant: Variant;
  detail?: string;
  onRetry?: () => void;
  retrying?: boolean;
}

const COPY: Record<Variant, { title: string; icon: any; cls: string }> = {
  no_data: {
    title: "No verified data found",
    icon: Inbox,
    cls: "border-white/10 bg-white/[0.02] text-muted-foreground",
  },
  unavailable: {
    title: "Source unavailable",
    icon: AlertCircle,
    cls: "border-red-500/30 bg-red-500/5 text-red-300",
  },
  verification: {
    title: "Verification required",
    icon: ShieldQuestion,
    cls: "border-yellow-500/30 bg-yellow-500/5 text-yellow-300",
  },
  empty: {
    title: "Run a probe to see live data",
    icon: Eye,
    cls: "border-white/10 bg-white/[0.02] text-muted-foreground",
  },
};

export function StateMessage({ variant, detail, onRetry, retrying }: StateMessageProps) {
  const { title, icon: Icon, cls } = COPY[variant];
  return (
    <div className={`flex items-start gap-3 rounded-lg border p-4 text-sm ${cls}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1">
        <div className="font-medium text-foreground">{title}</div>
        {detail && <div className="mt-1 text-xs">{detail}</div>}
      </div>
      {onRetry && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onRetry}
          disabled={retrying}
          className="shrink-0"
        >
          <RefreshCcw className={`h-3 w-3 ${retrying ? "animate-spin" : ""}`} />
          Retry
        </Button>
      )}
    </div>
  );
}
