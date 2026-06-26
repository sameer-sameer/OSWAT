"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ServerCog, Loader2, Plus, Shield, Globe } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StateMessage } from "@/components/dashboard/state-message";
import { ResultCard } from "@/components/dashboard/result-card";
import { ProviderStatus } from "@/components/dashboard/provider-status";
import { AiSummary } from "@/components/dashboard/ai-summary";
import { SourcePill, Unavailable } from "@/components/dashboard/source-pill";
import { addEntity, recordSearch } from "@/lib/workspace-store";
import { toast } from "@/components/ui/use-toast";

interface IpReport {
  ip: string;
  reverseDns: string[] | null;
  geo: any;
  abuseipdb: any;
  virustotal: any;
  greynoise: any;
  shodan: any;
  ipinfo: any;
  otx: any;
  sources: string[];
  fetchedAt: string;
}

export default function IpPage() {
  const [ip, setIp] = useState("");
  const [data, setData] = useState<IpReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!ip.trim()) return;
    setLoading(true); setError(null); setData(null);
    try {
      const res = await fetch(`/api/intel/ip?ip=${encodeURIComponent(ip.trim())}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || json?.error || `HTTP ${res.status}`);
      const safe: IpReport = {
        ...json,
        sources: Array.isArray(json?.sources) ? json.sources : [],
      };
      setData(safe);
      recordSearch("ip", ip.trim());
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }

  function save() {
    if (!data) return;
    addEntity({
      type: "ip", value: data.ip,
      metadata: {
        abuseipdb: data.abuseipdb,
        greynoise: data.greynoise,
        shodan: data.shodan,
        otx: data.otx,
      },
      source: "OSWAT IP Module",
    });
    toast({ title: "Saved", description: `IP ${data.ip} added.` });
  }

  // Pull a single risk number from the strongest signal we have.
  function riskScore(): number {
    if (!data) return 0;
    const ab = data.abuseipdb?.abuseConfidenceScore;
    if (typeof ab === "number") return Math.min(100, ab);
    if (data.greynoise?.classification === "malicious") return 80;
    const vtMal = data.virustotal?.lastAnalysisStats?.malicious;
    if (typeof vtMal === "number" && vtMal > 0) return Math.min(100, 30 + vtMal * 7);
    if (data.shodan?.vulns?.length > 0) return Math.min(80, 20 + data.shodan.vulns.length * 5);
    return 5;
  }

  const risk = data ? riskScore() : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="IP Intelligence"
        description="Multi-source enrichment: reverse DNS, geo, ASN, AbuseIPDB, VirusTotal, GreyNoise, Shodan, IPinfo, OTX."
        icon={<ServerCog className="h-6 w-6" />}
        badge="LIVE"
      />

      <Card>
        <CardHeader><CardTitle>IP Lookup</CardTitle>
          <CardDescription>IPv4 or IPv6 — public OSINT only.</CardDescription></CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input placeholder="8.8.8.8" value={ip} onChange={(e) => setIp(e.target.value)} onKeyDown={(e) => e.key === "Enter" && run()} className="flex-1" />
            <Button onClick={run} disabled={loading || !ip.trim()} size="lg">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ServerCog className="h-4 w-4" />}
              {loading ? "Probing…" : "Lookup"}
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
            title={`IP ${data.ip}`}
            subtitle={`${data.geo?.country || "—"} · ${data.geo?.city || "—"} · ASN ${data.shodan?.asn || data.ipinfo?.org || "—"}`}
            sources={data.sources}
            timestamp={data.fetchedAt}
            confidence={Math.max(20, Math.min(100, data.sources.length * 15))}
            verification={data.sources.length >= 3 ? "verified" : data.sources.length >= 2 ? "partial" : "unverified"}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-white/5 bg-white/[0.02] p-3 text-sm">
                <div className="text-xs uppercase tracking-wider text-muted-foreground">Risk score</div>
                <div className={`mt-1 text-3xl font-bold ${risk >= 60 ? "text-red-400" : risk >= 30 ? "text-yellow-400" : "text-green-400"}`}>
                  {risk}<span className="text-base text-muted-foreground">/100</span>
                </div>
              </div>
              <div className="rounded-lg border border-white/5 bg-white/[0.02] p-3 text-sm">
                <div className="text-xs uppercase tracking-wider text-muted-foreground">Reverse DNS</div>
                <div className="mt-1 font-mono text-xs">
                  {data.reverseDns?.length ? data.reverseDns.join(", ") : "—"}
                </div>
              </div>
            </div>
          </ResultCard>

          <Tabs defaultValue="reputation">
            <TabsList>
              <TabsTrigger value="reputation">Reputation</TabsTrigger>
              <TabsTrigger value="geo">Geo / ASN</TabsTrigger>
              <TabsTrigger value="shodan">Shodan</TabsTrigger>
              <TabsTrigger value="otx">OTX</TabsTrigger>
            </TabsList>

            <TabsContent value="reputation">
              <div className="grid gap-3 md:grid-cols-3">
                <Card>
                  <CardHeader><CardTitle className="text-base">AbuseIPDB</CardTitle></CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <ProviderStatus provider={data.abuseipdb?.source} configured={data.abuseipdb?.configured} warning={data.abuseipdb?.warning} />
                    {data.abuseipdb?.abuseConfidenceScore !== null ? (
                      <>
                        <Row k="Confidence" v={`${data.abuseipdb.abuseConfidenceScore}/100`} />
                        <Row k="Reports" v={String(data.abuseipdb.totalReports ?? "—")} />
                        <Row k="ISP" v={data.abuseipdb.isp || "—"} />
                        <Row k="Last reported" v={data.abuseipdb.lastReportedAt || "—"} />
                      </>
                    ) : <Unavailable reason={data.abuseipdb?.warning || "no data"} />}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-base">VirusTotal</CardTitle></CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <ProviderStatus provider={data.virustotal?.source} configured={data.virustotal?.configured} warning={data.virustotal?.warning} />
                    {data.virustotal?.lastAnalysisStats ? (
                      <>
                        <Row k="Malicious" v={String(data.virustotal.lastAnalysisStats.malicious)} />
                        <Row k="Suspicious" v={String(data.virustotal.lastAnalysisStats.suspicious)} />
                        <Row k="Harmless" v={String(data.virustotal.lastAnalysisStats.harmless)} />
                        <Row k="Reputation" v={String(data.virustotal.reputation ?? "—")} />
                      </>
                    ) : <Unavailable reason={data.virustotal?.warning || "no data"} />}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-base">GreyNoise</CardTitle></CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <ProviderStatus provider={data.greynoise?.source} configured={data.greynoise?.configured} warning={data.greynoise?.warning} />
                    {data.greynoise?.classification ? (
                      <>
                        <Row k="Classification" v={data.greynoise.classification} />
                        <Row k="Noise" v={data.greynoise.noise === true ? "yes" : "no"} />
                        <Row k="RIOT" v={data.greynoise.riot === true ? "yes" : "no"} />
                        <Row k="Name" v={data.greynoise.name || "—"} />
                      </>
                    ) : <Unavailable reason={data.greynoise?.warning || "no data"} />}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="geo">
              <div className="grid gap-3 md:grid-cols-2">
                <Card>
                  <CardHeader><CardTitle className="text-base">ip-api.com</CardTitle></CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    {data.geo && !data.geo.error ? (
                      <>
                        <Row k="Country" v={data.geo.country || "—"} />
                        <Row k="City" v={data.geo.city || "—"} />
                        <Row k="Region" v={data.geo.regionName || "—"} />
                        <Row k="ISP" v={data.geo.isp || "—"} />
                        <Row k="AS" v={data.geo.as || "—"} />
                        <Row k="Lat / Lng" v={`${data.geo.lat ?? "—"}, ${data.geo.lon ?? "—"}`} mono />
                      </>
                    ) : <Unavailable reason={data.geo?.error || "no data"} />}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-base">IPinfo</CardTitle></CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <ProviderStatus provider={data.ipinfo?.source} configured={data.ipinfo?.configured} warning={data.ipinfo?.warning} />
                    {data.ipinfo?.country ? (
                      <>
                        <Row k="Country" v={data.ipinfo.country || "—"} />
                        <Row k="Region" v={data.ipinfo.region || "—"} />
                        <Row k="City" v={data.ipinfo.city || "—"} />
                        <Row k="Org" v={data.ipinfo.org || "—"} />
                        <Row k="Postal" v={data.ipinfo.postal || "—"} />
                        <Row k="Timezone" v={data.ipinfo.timezone || "—"} />
                      </>
                    ) : <Unavailable reason={data.ipinfo?.warning || "no data"} />}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="shodan">
              <Card>
                <CardHeader><CardTitle className="text-base flex items-center gap-2"><Shield className="h-4 w-4 text-neon-blue" /> Shodan</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <ProviderStatus provider={data.shodan?.source} configured={data.shodan?.configured} warning={data.shodan?.warning} />
                  {data.shodan?.ports?.length > 0 ? (
                    <>
                      <Row k="Org / ISP" v={`${data.shodan.org || "—"} / ${data.shodan.isp || "—"}`} />
                      <Row k="ASN" v={data.shodan.asn || "—"} />
                      <Row k="Location" v={`${data.shodan.country || "—"} ${data.shodan.city || ""}`} />
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">Open ports</div>
                        <div className="flex flex-wrap gap-1">{data.shodan.ports.map((p: number) => <Badge key={p} variant="default">{p}</Badge>)}</div>
                      </div>
                      {data.shodan.vulns?.length > 0 && (
                        <div>
                          <div className="text-xs text-muted-foreground mt-2 mb-1">Known CVEs</div>
                          <div className="flex flex-wrap gap-1">{data.shodan.vulns.slice(0, 24).map((v: string) => <Badge key={v} variant="destructive" className="font-mono text-[10px]">{v}</Badge>)}</div>
                        </div>
                      )}
                    </>
                  ) : <Unavailable reason={data.shodan?.warning || "no data"} />}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="otx">
              <Card>
                <CardHeader><CardTitle className="text-base flex items-center gap-2"><Globe className="h-4 w-4 text-neon-blue" /> AlienVault OTX</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <ProviderStatus provider="AlienVault OTX" configured={data.otx?.configured} warning={data.otx?.warning} />
                  {data.otx?.data?.pulse_info?.count > 0 ? (
                    <>
                      <Row k="Pulses referencing this IP" v={String(data.otx.data.pulse_info.count)} />
                      <div className="max-h-60 overflow-y-auto scrollbar-thin space-y-1 mt-2">
                        {data.otx.data.pulse_info.pulses?.slice(0, 10).map((p: any) => (
                          <div key={p.id} className="rounded border border-white/5 bg-white/[0.02] p-2 text-xs">
                            <div className="font-medium">{p.name}</div>
                            <div className="text-[10px] text-muted-foreground">{p.adversary || "—"} · {p.created}</div>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : <Unavailable reason={data.otx?.warning || "no OTX pulses for this indicator"} />}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <AiSummary scope="ip" evidence={data} />
          <Card><CardContent className="pt-6"><SourcePill sources={data.sources} /></CardContent></Card>
        </motion.div>
      )}
    </div>
  );
}

function Row({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <div className="text-xs text-muted-foreground">{k}</div>
      <div className={mono ? "font-mono text-xs" : "text-xs"}>{v}</div>
    </div>
  );
}
