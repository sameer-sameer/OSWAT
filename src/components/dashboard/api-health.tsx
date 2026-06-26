"use client";

import { useEffect, useState } from "react";
import { Activity, Loader2, RefreshCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StateMessage } from "@/components/dashboard/state-message";

interface Check {
  source: string;
  status: "ok" | "degraded" | "down";
  latencyMs: number | null;
  detail?: string;
}

interface HealthResponse {
  checkedAt: string;
  checks: Check[];
  integrations: Record<string, string>;
}

export function ApiHealth() {
  const [data, setData] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Health check failed");
      setData(json);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const id = setInterval(load, 60_000);
    return () => clearInterval(id);
  }, []);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-neon-blue" /> API Health
            </CardTitle>
            <CardDescription>
              Live status of upstream public OSINT sources · auto-refreshes every minute
            </CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={load} disabled={loading}>
            {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {error ? (
          <StateMessage variant="unavailable" detail={error} onRetry={load} retrying={loading} />
        ) : !data && loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Probing endpoints…
          </div>
        ) : !data ? (
          <StateMessage variant="empty" />
        ) : (
          <>
            <div className="grid gap-2 sm:grid-cols-2">
              {data.checks.map((c) => (
                <div key={c.source} className="flex items-center justify-between gap-3 rounded-lg border border-white/5 bg-white/[0.02] p-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{c.source}</div>
                    <div className="text-[10px] text-muted-foreground">
                      {c.detail || "—"} · {c.latencyMs !== null ? `${c.latencyMs}ms` : "—"}
                    </div>
                  </div>
                  <Badge
                    variant={
                      c.status === "ok" ? "success" : c.status === "degraded" ? "warning" : "destructive"
                    }
                  >
                    {c.status.toUpperCase()}
                  </Badge>
                </div>
              ))}
            </div>
            <div className="mt-3 grid gap-2 text-[11px] sm:grid-cols-2">
              {Object.entries(data.integrations).map(([k, v]) => (
                <div key={k} className="rounded border border-white/5 bg-white/[0.02] px-2 py-1.5">
                  <span className="text-muted-foreground">{k}:</span> <span className="font-mono">{v}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 text-[10px] text-muted-foreground">
              Last checked: {new Date(data.checkedAt).toLocaleString()}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
