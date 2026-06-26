"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Hash, Loader2, Plus, ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StateMessage } from "@/components/dashboard/state-message";
import { ResultCard } from "@/components/dashboard/result-card";
import { ProviderStatus } from "@/components/dashboard/provider-status";
import { AiSummary } from "@/components/dashboard/ai-summary";
import { SourcePill, Unavailable } from "@/components/dashboard/source-pill";
import { addEntity, recordSearch } from "@/lib/workspace-store";
import { toast } from "@/components/ui/use-toast";

interface HashReport {
  hash: string;
  malwarebazaar: any;
  virustotal: any;
  hybrid_analysis: any;
  sources: string[];
  fetchedAt: string;
}

export default function HashPage() {
  const [hash, setHash] = useState("");
  const [data, setData] = useState<HashReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    const v = hash.trim();
    if (!v) return;
    setLoading(true); setError(null); setData(null);
    try {
      const res = await fetch(`/api/intel/hash?h=${encodeURIComponent(v)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || json?.error || `HTTP ${res.status}`);
      const safe: HashReport = { ...json, sources: Array.isArray(json?.sources) ? json.sources : [] };
      setData(safe);
      recordSearch("hash", v);
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }

  function save() {
    if (!data) return;
    addEntity({
      type: "hash", value: data.hash,
      metadata: { malwarebazaar: data.malwarebazaar, virustotal: data.virustotal, hybrid: data.hybrid_analysis },
      source: "OSWAT Hash Module",
    });
    toast({ title: "Saved", description: "Hash added to workspace." });
  }

  const vtStats = data?.virustotal?.lastAnalysisStats;
  const ratio = vtStats ? `${vtStats.malicious}/${(vtStats.malicious || 0) + (vtStats.suspicious || 0) + (vtStats.undetected || 0) + (vtStats.harmless || 0) + (vtStats.timeout || 0)}` : "—";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hash Analysis"
        description="MD5 / SHA-1 / SHA-256 lookup across MalwareBazaar, VirusTotal and Hybrid Analysis."
        icon={<Hash className="h-6 w-6" />}
        badge="LIVE"
      />

      <Card>
        <CardHeader><CardTitle>Hash Lookup</CardTitle><CardDescription>Paste any MD5, SHA-1, or SHA-256.</CardDescription></CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input placeholder="e.g. 44d88612fea8a8f36de82e1278abb02f" value={hash} onChange={(e) => setHash(e.target.value)} onKeyDown={(e) => e.key === "Enter" && run()} className="flex-1 font-mono" />
            <Button onClick={run} disabled={loading || !hash.trim()} size="lg">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Hash className="h-4 w-4" />}
              {loading ? "Looking up…" : "Lookup"}
            </Button>
            {data && (
              <Button variant="glass" size="lg" onClick={save}><Plus className="h-4 w-4" /> Save</Button>
            )}
          </div>
          {error && <div className="mt-3"><StateMessage variant="unavailable" detail={error} onRetry={run} retrying={loading} /></div>}
        </CardContent>
      </Card>

      {data && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <ResultCard
            title={`Hash ${data.hash.slice(0, 24)}…`}
            subtitle={`VT detections: ${ratio} · Family: ${data.malwarebazaar?.records?.[0]?.family || data.hybrid_analysis?.family || "—"}`}
            sources={data.sources}
            timestamp={data.fetchedAt}
            confidence={Math.min(100, data.sources.length * 25)}
            verification={data.sources.length >= 2 ? "verified" : data.sources.length === 1 ? "partial" : "unverified"}
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="MalwareBazaar" value={String(data.malwarebazaar?.records?.length ?? 0)} />
              <Stat label="VT malicious"  value={String(vtStats?.malicious ?? "—")} />
              <Stat label="Hybrid score"  value={String(data.hybrid_analysis?.threatScore ?? "—")} />
            </div>
          </ResultCard>

          <div className="grid gap-3 md:grid-cols-3">
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><ShieldAlert className="h-4 w-4 text-neon-blue" /> MalwareBazaar</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <ProviderStatus provider="MalwareBazaar" configured={true} warning={data.malwarebazaar?.warning} />
                {data.malwarebazaar?.records?.length > 0 ? data.malwarebazaar.records.slice(0, 3).map((r: any) => (
                  <div key={r.sha256} className="rounded border border-white/5 bg-white/[0.02] p-2">
                    <div className="font-mono break-all text-[10px]">{r.sha256}</div>
                    <div className="text-xs">Family: <Badge variant="purple">{r.family || "—"}</Badge></div>
                    <div className="text-[10px] text-muted-foreground">Tags: {r.tags?.join(", ") || "—"}</div>
                    <a href={r.reference} target="_blank" rel="noreferrer" className="text-[10px] text-neon-blue hover:underline">View on MalwareBazaar →</a>
                  </div>
                )) : <Unavailable reason="No sample record" />}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">VirusTotal</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <ProviderStatus provider={data.virustotal?.source} configured={data.virustotal?.configured} warning={data.virustotal?.warning} />
                {vtStats ? (
                  <>
                    <Row k="Malicious"  v={String(vtStats.malicious)} />
                    <Row k="Suspicious" v={String(vtStats.suspicious)} />
                    <Row k="Harmless"   v={String(vtStats.harmless)} />
                    <Row k="Undetected" v={String(vtStats.undetected)} />
                    <Row k="Reputation" v={String(data.virustotal.reputation ?? "—")} />
                  </>
                ) : <Unavailable reason={data.virustotal?.warning || "no data"} />}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Hybrid Analysis</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <ProviderStatus provider={data.hybrid_analysis?.source} configured={data.hybrid_analysis?.configured} warning={data.hybrid_analysis?.warning} />
                {data.hybrid_analysis?.verdict ? (
                  <>
                    <Row k="Verdict" v={data.hybrid_analysis.verdict} />
                    <Row k="Family"  v={data.hybrid_analysis.family || "—"} />
                    <Row k="Threat score" v={String(data.hybrid_analysis.threatScore ?? "—")} />
                    <Row k="Environment" v={data.hybrid_analysis.environmentDescription || "—"} />
                  </>
                ) : <Unavailable reason={data.hybrid_analysis?.warning || "no data"} />}
              </CardContent>
            </Card>
          </div>

          <AiSummary scope="hash" evidence={data} />
          <Card><CardContent className="pt-6"><SourcePill sources={data.sources} /></CardContent></Card>
        </motion.div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/5 bg-white/[0.02] p-3 text-center">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-bold">{value}</div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <div className="text-xs text-muted-foreground">{k}</div>
      <div className="font-mono text-xs">{v}</div>
    </div>
  );
}
