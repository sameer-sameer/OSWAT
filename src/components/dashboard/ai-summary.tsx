"use client";

import { useState } from "react";
import { Brain, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StateMessage } from "@/components/dashboard/state-message";

interface AiSummaryProps {
  scope: "domain" | "email" | "phone" | "username" | "ip" | "hash";
  // Module-typed payloads vary — use `any` here so the component is generic
  // across all intelligence module reports without forcing every report
  // interface to declare an index signature.
  evidence: any;
  /** Optional preset summary returned directly from the module's payload */
  initial?: string;
}

/**
 * Per-module AI summary. Posts the module's actual result payload to
 * /api/intel/llm. The LLM is only invoked if a provider is configured;
 * otherwise the rule engine returns a deterministic summary.
 *
 * Never invents indicators beyond what's in `evidence`.
 */
export function AiSummary({ scope, evidence, initial }: AiSummaryProps) {
  const [summary, setSummary] = useState<string | null>(initial || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [engine, setEngine] = useState<{ provider: string; model: string } | null>(null);

  async function run() {
    setLoading(true);
    setError(null);
    try {
      const wrapped = [
        {
          type: scope,
          value: (evidence as any)?.domain ?? (evidence as any)?.email ?? (evidence as any)?.raw ?? (evidence as any)?.ip ?? (evidence as any)?.query ?? (evidence as any)?.hash ?? scope,
          metadata: evidence,
          source: `OSWAT ${scope} module`,
          addedAt: new Date().toISOString(),
        },
      ];
      const res = await fetch("/api/intel/llm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entities: wrapped, useLlm: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      const text = [json.executiveSummary, "", json.technicalSummary].filter(Boolean).join("\n");
      setSummary(text);
      setEngine(json.engine);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Brain className="h-4 w-4 text-neon-blue" /> AI Summary
            </CardTitle>
            <CardDescription>
              Generated from this module's actual response. Falls back to the local rule engine when no LLM is configured.
            </CardDescription>
          </div>
          <Button onClick={run} disabled={loading} size="sm">
            {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
            {loading ? "Thinking…" : summary ? "Re-generate" : "Generate"}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {error && <StateMessage variant="unavailable" detail={error} onRetry={run} retrying={loading} />}
        {!summary && !error && !loading && (
          <StateMessage variant="empty" detail="Click Generate to synthesize this evidence." />
        )}
        {summary && (
          <>
            <pre className="whitespace-pre-wrap break-words rounded-lg border border-white/5 bg-black/30 p-3 text-xs leading-relaxed font-mono">
              {summary}
            </pre>
            {engine && (
              <div className="mt-2 text-[10px] text-muted-foreground">
                Engine: <Badge variant="outline" className="text-[9px]">{engine.provider}</Badge>{" "}
                <Badge variant="outline" className="text-[9px]">{engine.model}</Badge>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
