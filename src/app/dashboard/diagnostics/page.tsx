"use client";

import { useEffect, useState } from "react";
import { Activity, AlertCircle, CheckCircle2, Loader2, RefreshCw, Settings, Stethoscope } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StateMessage } from "@/components/dashboard/state-message";

interface ProviderProbe {
  provider: string;
  scope: string;
  url: string | null;
  configured: boolean;
  status: "ok" | "degraded" | "down" | "skipped";
  httpStatus: number | null;
  latencyMs: number | null;
  detail: string;
}

interface EnvCheck { key: string; scope: string; required: boolean; configured: boolean; hint: string }

interface DiagPayload {
  checkedAt: string;
  env: {
    checks: EnvCheck[];
    missingRequired: string[];
    optionalConfigured: number;
    optionalTotal: number;
  };
  probes: ProviderProbe[];
  counts: { ok: number; degraded: number; down: number; skipped: number; configured: number; total: number };
}

const BADGE: Record<ProviderProbe["status"], any> = {
  ok: "success",
  degraded: "warning",
  down: "destructive",
  skipped: "outline",
};

export default function DiagnosticsPage() {
  const [data, setData] = useState<DiagPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/diagnostics", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setData(json);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Diagnostics"
        description="End-to-end provider health, key configuration and reachability."
        icon={<Stethoscope className="h-6 w-6" />}
        badge="DIAGNOSTIC"
      >
        <Button onClick={load} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Re-run
        </Button>
      </PageHeader>

      {error && <StateMessage variant="unavailable" detail={error} onRetry={load} retrying={loading} />}

      {!data && loading && (
        <div className="text-sm text-muted-foreground">
          <Loader2 className="inline h-4 w-4 animate-spin" /> Probing providers…
        </div>
      )}

      {data && (
        <>
          <div className="grid gap-3 md:grid-cols-4">
            <Tile label="OK"        value={data.counts.ok}        accent="text-green-400" />
            <Tile label="Degraded"  value={data.counts.degraded}  accent="text-yellow-400" />
            <Tile label="Down"      value={data.counts.down}      accent="text-red-400" />
            <Tile label="Skipped"   value={data.counts.skipped}   accent="text-muted-foreground" />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Settings className="h-4 w-4 text-neon-blue" /> Environment</CardTitle>
              <CardDescription>
                Required keys must be present for OSWAT to function. Optional keys unlock additional providers.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data.env.missingRequired.length > 0 ? (
                <div className="mb-3 rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-300">
                  <AlertCircle className="inline h-4 w-4 mr-1" />
                  Missing required: {data.env.missingRequired.map((k) => (
                    <code key={k} className="ml-1 rounded bg-black/30 px-1 font-mono">{k}</code>
                  ))}
                </div>
              ) : (
                <div className="mb-3 rounded-lg border border-green-500/30 bg-green-500/5 p-3 text-sm text-green-300">
                  <CheckCircle2 className="inline h-4 w-4 mr-1" />
                  All required keys present. Optional: {data.env.optionalConfigured}/{data.env.optionalTotal}.
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs uppercase text-muted-foreground">
                    <tr className="border-b border-white/10">
                      <th className="py-2 text-left">Key</th>
                      <th className="py-2 text-left">Scope</th>
                      <th className="py-2 text-left">Required</th>
                      <th className="py-2 text-left">Configured</th>
                      <th className="py-2 text-left">Hint</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.env.checks.map((c) => (
                      <tr key={c.key} className="border-b border-white/5">
                        <td className="py-2 font-mono text-xs">{c.key}</td>
                        <td className="py-2 text-xs">{c.scope}</td>
                        <td className="py-2 text-xs">{c.required ? <Badge variant="warning">required</Badge> : <Badge variant="outline">optional</Badge>}</td>
                        <td className="py-2 text-xs">{c.configured ? <Badge variant="success">yes</Badge> : <Badge variant="outline">no</Badge>}</td>
                        <td className="py-2 text-xs text-muted-foreground">{c.hint}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Activity className="h-4 w-4 text-neon-blue" /> Provider probes</CardTitle>
              <CardDescription>
                Live HEAD/GET against each upstream source. Configured but unauthenticated endpoints surface as "degraded".
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs uppercase text-muted-foreground">
                    <tr className="border-b border-white/10">
                      <th className="py-2 text-left">Provider</th>
                      <th className="py-2 text-left">Scope</th>
                      <th className="py-2 text-left">Configured</th>
                      <th className="py-2 text-left">HTTP</th>
                      <th className="py-2 text-left">Latency</th>
                      <th className="py-2 text-left">Status</th>
                      <th className="py-2 text-left">Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.probes.map((p) => (
                      <tr key={p.provider} className="border-b border-white/5">
                        <td className="py-2">{p.provider}</td>
                        <td className="py-2 text-xs text-muted-foreground">{p.scope}</td>
                        <td className="py-2">{p.configured ? <Badge variant="success">yes</Badge> : <Badge variant="outline">no</Badge>}</td>
                        <td className="py-2 font-mono text-xs">{p.httpStatus ?? "—"}</td>
                        <td className="py-2 font-mono text-xs">{p.latencyMs !== null ? `${p.latencyMs}ms` : "—"}</td>
                        <td className="py-2"><Badge variant={BADGE[p.status]}>{p.status.toUpperCase()}</Badge></td>
                        <td className="py-2 text-xs text-muted-foreground max-w-xs truncate" title={p.detail}>{p.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-3 text-[10px] text-muted-foreground">
                Probed at {new Date(data.checkedAt).toLocaleString()}.
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function Tile({ label, value, accent }: { label: string; value: number; accent: string }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
        <div className={`text-3xl font-bold ${accent}`}>{value}</div>
      </CardContent>
    </Card>
  );
}
