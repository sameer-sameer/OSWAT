"use client";

import { useEffect, useState } from "react";
import { Activity, ExternalLink, Loader2, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SourcePill } from "@/components/dashboard/source-pill";
import { StateMessage } from "@/components/dashboard/state-message";
import { Input } from "@/components/ui/input";

interface ThreatRecord {
  id: string;
  type: string;
  indicator: string;
  threat: string | null;
  tags: string[];
  reporter: string | null;
  date: string;
  source: string;
  url: string | null;
}

interface ThreatApi {
  fetchedAt: string;
  sources: { source: string; records: number; error?: string }[];
  records: ThreatRecord[];
}

export default function ThreatsPage() {
  const [data, setData] = useState<ThreatApi | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/intel/threats");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Feed unavailable");
      setData(json);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const filtered = data?.records.filter((r) =>
    !filter ||
    r.indicator.toLowerCase().includes(filter.toLowerCase()) ||
    r.threat?.toLowerCase().includes(filter.toLowerCase()) ||
    r.tags.some((t) => t.toLowerCase().includes(filter.toLowerCase()))
  ) || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Threat Intelligence"
        description="Live indicators from free, public threat feeds — URLhaus (abuse.ch) + optional AlienVault OTX."
        icon={<Activity className="h-6 w-6" />}
        badge="LIVE FEEDS"
      >
        <Button variant="glass" size="sm" onClick={load} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Refresh
        </Button>
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle>Feed Status</CardTitle>
          <CardDescription>Health of each upstream feed</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {!data && loading && (
            <div className="text-sm text-muted-foreground"><Loader2 className="inline h-4 w-4 animate-spin" /> Loading feeds…</div>
          )}
          {error && (
            <StateMessage variant="unavailable" detail={error} onRetry={load} retrying={loading} />
          )}
          {data?.sources.map((s) => (
            <div key={s.source} className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] p-3 text-sm">
              <div>
                <div className="font-medium">{s.source}</div>
                {s.error && <div className="text-xs text-yellow-400 mt-0.5">⚠ {s.error}</div>}
              </div>
              {s.error ? (
                <Badge variant="warning">Unavailable</Badge>
              ) : (
                <Badge variant="success">{s.records} records</Badge>
              )}
            </div>
          ))}
          {data && (
            <div className="pt-2 text-xs text-muted-foreground">
              Fetched at {new Date(data.fetchedAt).toLocaleString()}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent Indicators of Compromise</CardTitle>
          <CardDescription>Real malicious URLs and indicators reported by the OSINT community in the last hours.</CardDescription>
        </CardHeader>
        <CardContent>
          <Input
            placeholder="Filter by indicator, threat type, or tag…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="mb-3 max-w-md"
          />
          {!data && loading ? (
            <div className="text-sm text-muted-foreground"><Loader2 className="inline h-4 w-4 animate-spin" /> Loading…</div>
          ) : filtered.length === 0 ? (
            <StateMessage
              variant="no_data"
              detail={data?.records.length === 0 ? "Upstream feeds returned no indicators." : "No records match the filter."}
              onRetry={load}
              retrying={loading}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs uppercase text-muted-foreground">
                  <tr className="border-b border-white/10">
                    <th className="py-2 text-left">Type</th>
                    <th className="py-2 text-left">Indicator</th>
                    <th className="py-2 text-left">Threat</th>
                    <th className="py-2 text-left">Tags</th>
                    <th className="py-2 text-left">Reported</th>
                    <th className="py-2 text-left">Source</th>
                    <th className="py-2 text-left"></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice(0, 200).map((r) => (
                    <tr key={r.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                      <td className="py-2"><Badge variant="default">{r.type}</Badge></td>
                      <td className="py-2 font-mono text-xs max-w-md break-all">{r.indicator}</td>
                      <td className="py-2">{r.threat || "—"}</td>
                      <td className="py-2">
                        <div className="flex flex-wrap gap-1">
                          {r.tags.slice(0, 3).map((t) => (
                            <Badge key={t} variant="purple" className="text-[9px]">{t}</Badge>
                          ))}
                        </div>
                      </td>
                      <td className="py-2 font-mono text-xs">{r.date.slice(0, 10)}</td>
                      <td className="py-2 text-xs text-muted-foreground">{r.source}</td>
                      <td className="py-2">
                        {r.url && (
                          <a href={r.url} target="_blank" rel="noreferrer" className="text-neon-blue">
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>About these feeds</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p><strong className="text-foreground">URLhaus (abuse.ch)</strong> — Free, no API key. Community-reported malicious URLs. <a href="https://urlhaus.abuse.ch/" target="_blank" rel="noreferrer" className="text-neon-blue">urlhaus.abuse.ch</a></p>
          <p><strong className="text-foreground">AlienVault OTX</strong> — Optional. Set <code className="rounded bg-white/5 px-1">OTX_API_KEY</code> in <code className="rounded bg-white/5 px-1">.env</code> to enable.</p>
          <SourcePill sources={data?.sources.map((s) => s.source) || []} />
        </CardContent>
      </Card>
    </div>
  );
}
