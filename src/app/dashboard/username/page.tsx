"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Search, CheckCircle2, XCircle, ExternalLink, Loader2, Plus } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SourcePill } from "@/components/dashboard/source-pill";
import { StateMessage } from "@/components/dashboard/state-message";
import { ResultCard } from "@/components/dashboard/result-card";
import { usernameConfidence, verificationFromConfidence } from "@/lib/intel/confidence";
import { addEntity, recordSearch } from "@/lib/workspace-store";
import { toast } from "@/components/ui/use-toast";
import type { PlatformProbe } from "@/lib/intel/username";

interface ApiResponse {
  query: string;
  runAt: string;
  total: number;
  found: number;
  notFound: number;
  unavailable: number;
  results: PlatformProbe[];
}

const HTTP_USER_AGENT_NOTE = "Probes mirror the Sherlock / Maigret strategy: direct HEAD/GET requests against each platform's public profile URL, classifying status codes and absence markers.";

export default function UsernamePage() {
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runScan() {
    if (!username.trim()) return;
    setLoading(true);
    setData(null);
    setError(null);
    try {
      const res = await fetch(`/api/intel/username?u=${encodeURIComponent(username.trim())}`);
      const json = await res.json();
      if (!res.ok) {
        const detail = json?.code ? `[${json.code}] ${json.error || ""} — ${json.detail || ""}` : json?.error;
        throw new Error(detail || `Lookup failed (HTTP ${res.status})`);
      }
      const safe = {
        ...json,
        results: Array.isArray(json?.results) ? json.results : [],
        total: typeof json?.total === "number" ? json.total : 0,
        found: typeof json?.found === "number" ? json.found : 0,
        notFound: typeof json?.notFound === "number" ? json.notFound : 0,
        unavailable: typeof json?.unavailable === "number" ? json.unavailable : 0,
        runAt: json?.runAt || new Date().toISOString(),
      };
      setData(safe as ApiResponse);
      recordSearch("username", username.trim());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function saveToWorkspace() {
    if (!data) return;
    addEntity({
      type: "username",
      value: data.query,
      metadata: {
        foundOn: data.results.filter((r) => r.status === "found").map((r) => r.platform),
        totalProbed: data.total,
      },
      source: "OSWAT Username Module",
    });
    toast({ title: "Saved to workspace", description: `Username "${data.query}" added.` });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Username Intelligence"
        description="Real-time HTTP probes against public profile URLs across 20+ platforms."
        icon={<Search className="h-6 w-6" />}
        badge="LIVE"
      />

      <Card>
        <CardHeader>
          <CardTitle>Probe Target</CardTitle>
          <CardDescription>
            HEAD/GET requests are issued directly against each platform — no third-party API. Investigate only handles you are authorized to.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              placeholder="Enter username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && runScan()}
              className="flex-1"
            />
            <Button onClick={runScan} disabled={loading || !username.trim()} size="lg">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              {loading ? "Enumerating profiles…" : "Run Probe"}
            </Button>
            {data && (
              <Button variant="glass" size="lg" onClick={saveToWorkspace}>
                <Plus className="h-4 w-4" /> Save
              </Button>
            )}
          </div>
          {error && (
            <div className="mt-3">
              <StateMessage variant="unavailable" detail={error} onRetry={runScan} retrying={loading} />
            </div>
          )}
          {data && (
            <div className="mt-4 grid gap-3 sm:grid-cols-4">
              <Stat label="Platforms" value={data.total} />
              <Stat label="Found" value={data.found} accent="text-green-400" />
              <Stat label="Not found" value={data.notFound} accent="text-muted-foreground" />
              <Stat label="Unavailable" value={data.unavailable} accent="text-yellow-400" />
            </div>
          )}
          {data && (
            <div className="mt-3 text-[10px] text-muted-foreground">{HTTP_USER_AGENT_NOTE}</div>
          )}
        </CardContent>
      </Card>

      {data && data.found === 0 && data.unavailable === data.total && (
        <StateMessage
          variant="unavailable"
          detail="Every platform probe failed (possible network or rate-limit issue)."
          onRetry={runScan}
          retrying={loading}
        />
      )}

      {data && data.found === 0 && data.unavailable < data.total && (
        <StateMessage
          variant="no_data"
          detail={`Probed ${data.total} platforms; no public profile matched "${data.query}".`}
        />
      )}

      {data && data.found > 0 && (() => {
        const conf = usernameConfidence(data);
        const verif = verificationFromConfidence(conf);
        return (
          <ResultCard
            title={`Aggregate result for @${data.query}`}
            subtitle={`Found on ${data.found} platform(s) · scanned ${data.total} · ${data.unavailable} unavailable`}
            sources={["HTTP probe of platform endpoints", "OSWAT platform registry"]}
            timestamp={data.runAt}
            confidence={conf}
            verification={verif}
          >
            <div className="text-xs text-muted-foreground">
              Confidence reflects the share of platforms that returned a definitive answer (found / not_found vs unavailable).
            </div>
          </ResultCard>
        );
      })()}

      {data && (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {data.results.map((r, i) => (
            <motion.div
              key={r.platform}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.015 }}
            >
              <div className="glass rounded-xl p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold">{r.platform}</div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{r.category}</div>
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 flex items-center gap-1 text-xs text-neon-blue hover:underline truncate"
                    >
                      <span className="truncate">{r.url.replace(/^https?:\/\//, "")}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  </div>
                  {r.status === "found" && (
                    <Badge variant="success"><CheckCircle2 className="mr-1 h-3 w-3" /> Found</Badge>
                  )}
                  {r.status === "not_found" && (
                    <Badge variant="outline"><XCircle className="mr-1 h-3 w-3" /> Not found</Badge>
                  )}
                  {r.status === "unavailable" && (
                    <Badge variant="warning">Unavailable</Badge>
                  )}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
                  <div>HTTP</div>
                  <div className="text-right font-mono text-foreground">{r.httpStatus ?? "—"}</div>
                  <div>Latency</div>
                  <div className="text-right font-mono text-foreground">
                    {r.responseTimeMs !== null ? `${r.responseTimeMs}ms` : "—"}
                  </div>
                </div>
                <div className="mt-2">
                  <SourcePill sources={[r.source]} />
                </div>
                {r.error && (
                  <div className="mt-2 text-[10px] text-yellow-400">⚠ {r.error}</div>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <div className="glass rounded-lg p-3">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`text-2xl font-bold ${accent || ""}`}>{value}</div>
    </div>
  );
}
