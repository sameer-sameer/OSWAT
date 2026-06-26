"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Clock, Database, ShieldQuestion } from "lucide-react";
import { cn } from "@/lib/utils";

export type Verification = "verified" | "partial" | "unverified" | "failed";

const VERIF: Record<Verification, { label: string; variant: any; icon: any }> = {
  verified:   { label: "VERIFIED",         variant: "success",     icon: CheckCircle2 },
  partial:    { label: "PARTIAL EVIDENCE", variant: "warning",     icon: ShieldQuestion },
  unverified: { label: "UNVERIFIED",       variant: "outline",     icon: ShieldQuestion },
  failed:     { label: "VERIFICATION FAILED", variant: "destructive", icon: ShieldQuestion },
};

interface ResultCardProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  sources: string[];
  timestamp: string;            // ISO
  confidence: number;           // 0-100
  verification: Verification;
  className?: string;
  children: React.ReactNode;
}

export function ResultCard({
  title,
  subtitle,
  sources,
  timestamp,
  confidence,
  verification,
  className,
  children,
}: ResultCardProps) {
  const v = VERIF[verification];
  const VIcon = v.icon;
  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="font-semibold leading-tight">{title}</div>
            {subtitle && <div className="mt-0.5 text-xs text-muted-foreground">{subtitle}</div>}
          </div>
          <Badge variant={v.variant}>
            <VIcon className="mr-1 h-3 w-3" /> {v.label}
          </Badge>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" /> {new Date(timestamp).toLocaleString()}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className={cn("h-1.5 w-1.5 rounded-full",
              confidence >= 80 ? "bg-green-400" :
              confidence >= 50 ? "bg-yellow-400" :
              confidence >  0  ? "bg-orange-400" : "bg-muted-foreground/40"
            )} />
            Confidence: {confidence}%
          </span>
          {sources.slice(0, 3).map((s) => (
            <span key={s} className="inline-flex items-center gap-1">
              <Database className="h-3 w-3" /> {s}
            </span>
          ))}
          {sources.length > 3 && (
            <span className="text-muted-foreground/60">+{sources.length - 3} sources</span>
          )}
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
