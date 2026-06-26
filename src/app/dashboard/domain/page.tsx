"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Globe, Loader2, ShieldCheck, Server, Network, Lock, Layers, Plus } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SourcePill, Unavailable } from "@/components/dashboard/source-pill";
import { StateMessage } from "@/components/dashboard/state-message";
import { ResultCard } from "@/components/dashboard/result-card";
import { domainConfidence, verificationFromConfidence } from "@/lib/intel/confidence";
import { addEntity, recordSearch } from "@/lib/workspace-store";
import { toast } from "@/components/ui/use-toast";
import type { DomainReport } from "@/lib/intel/domain";

export default function DomainPage() {
  const [domain, setDomain] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<DomainReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [runAt, setRunAt] = useState<string | null>(null);

  async function runScan() {
    if (!domain.trim()) return;
    setLoading(true);
    setData(null);
    setError(null);
    try {
      const res = await fetch(`/api/intel/domain?d=${encodeURIComponent(domain.trim())}`);
      const json = await res.json();
      if (!res.ok) {
        const detail = json?.code ? `[${json.code}] ${json.error || ""} — ${json.detail || ""}` : json?.error;
        throw new Error(detail || `Lookup failed (HTTP ${res.status})`);
      }
      const safe: DomainReport = {
        ...json,
        dns: Array.isArray(json?.dns) ? json.dns : [],
        subdomains: Array.isArray(json?.subdomains) ? json.subdomains : [],
        securityHeaders: Array.isArray(json?.securityHeaders) ? json.securityHeaders : [],
        technologies: Array.isArray(json?.technologies) ? json.technologies : [],
        ipReputations: Array.isArray(json?.ipReputations) ? json.ipReputations : [],
        sources: Array.isArray(json?.sources) ? json.sources : [],
        warnings: Array.isArray(json?.warnings) ? json.warnings : [],
      };
      setData(safe);
      setRunAt(new Date().toISOString());
      recordSearch("domain", domain.trim());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function saveToWorkspace() {
    if (!data) return;
    addEntity({
      type: "domain",
      value: data.domain,
      metadata: {
        ssl: data.ssl?.issuer,
        subdomainCount: data.subdomains.length,
        technologies: data.technologies,
      },
      source: "OSWAT Domain Module",
    });
    // Add resolved IPs as entities too
    data.dns
      .filter((r) => r.type === "A" || r.type === "AAAA")
      .forEach((r) =>
        addEntity({ type: "ip", value: r.value, source: `Resolved from ${data.domain}` })
      );
    toast({ title: "Saved to workspace", description: `${data.domain} + ${data.dns.filter(d => d.type === "A").length} IP(s) added.` });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Domain Intelligence"
        description="WHOIS/RDAP, DNS, SSL, subdomains, security headers and technology fingerprinting."
        icon={<Globe className="h-6 w-6" />}
        badge="LIVE"
      />

      <Card>
        <CardHeader>
          <CardTitle>Domain Recon</CardTitle>
          <CardDescription>
            Live data from RDAP, public DNS resolvers, the target's TLS handshake, crt.sh certificate transparency logs, and an HTTP probe.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              placeholder="example.com"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && runScan()}
              className="flex-1"
            />
            <Button onClick={runScan} disabled={loading || !domain.trim()} size="lg">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
              {loading ? "Probing…" : "Recon"}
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
            <div className="mt-3">
              <SourcePill sources={data.sources} />
            </div>
          )}
        </CardContent>
      </Card>

      {data && data.dns.length === 0 && !data.whois && (!data.ssl || data.ssl.error) && (
        <StateMessage
          variant="no_data"
          detail={`No DNS, WHOIS, or SSL response for ${data.domain}. The domain may be unregistered or unreachable.`}
          onRetry={runScan}
          retrying={loading}
        />
      )}

      {data && runAt && (() => {
        const conf = domainConfidence({
          hasWhois: !!data.whois && !data.whois.error,
          dnsRecords: data.dns.length,
          hasSsl: !!data.ssl && !data.ssl.error,
          subdomains: data.subdomains.length,
          techCount: data.technologies.length,
        });
        const verif = verificationFromConfidence(conf);
        return (
          <ResultCard
            title={`Recon summary for ${data.domain}`}
            subtitle={`DNS: ${data.dns.length} · Subdomains: ${data.subdomains.length} · Tech: ${data.technologies.length} · SSL: ${data.ssl && !data.ssl.error ? "valid" : "missing"}`}
            sources={data.sources}
            timestamp={runAt}
            confidence={conf}
            verification={verif}
          >
            <div className="text-xs text-muted-foreground">
              Confidence reflects which independent sources returned evidence (DNS, WHOIS/RDAP, TLS, crt.sh, HTTP probe).
            </div>
          </ResultCard>
        );
      })()}

      {data && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <Tabs defaultValue="dns">
            <TabsList>
              <TabsTrigger value="dns">DNS</TabsTrigger>
              <TabsTrigger value="whois">WHOIS</TabsTrigger>
              <TabsTrigger value="ssl">SSL</TabsTrigger>
              <TabsTrigger value="subdomains">Subdomains</TabsTrigger>
              <TabsTrigger value="headers">Security</TabsTrigger>
              <TabsTrigger value="tech">Technology</TabsTrigger>
            </TabsList>

            <TabsContent value="dns">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Server className="h-5 w-5 text-neon-blue" /> DNS Records</CardTitle>
                </CardHeader>
                <CardContent>
                  {data.dns.length === 0 ? (
                    <Unavailable reason="No DNS records resolved" />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="text-xs uppercase text-muted-foreground">
                          <tr className="border-b border-white/10">
                            <th className="py-2 text-left">Type</th>
                            <th className="py-2 text-left">Value</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.dns.map((r, i) => (
                            <tr key={i} className="border-b border-white/5">
                              <td className="py-2 w-20"><Badge variant="default">{r.type}</Badge></td>
                              <td className="py-2 font-mono text-xs break-all">{r.value}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="whois">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-neon-blue" /> WHOIS / RDAP</CardTitle>
                </CardHeader>
                <CardContent>
                  {data.whois ? (
                    <pre className="overflow-auto rounded-lg border border-white/10 bg-black/40 p-3 text-[11px] font-mono leading-relaxed scrollbar-thin max-h-[420px]">
                      {JSON.stringify(data.whois, null, 2)}
                    </pre>
                  ) : (
                    <Unavailable reason="WHOIS lookup failed" />
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="ssl">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Lock className="h-5 w-5 text-neon-blue" /> SSL Certificate</CardTitle>
                </CardHeader>
                <CardContent>
                  {data.ssl && !data.ssl.error ? (
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <Row k="Subject" v={data.ssl.subject || "—"} />
                      <Row k="Issuer" v={data.ssl.issuer || "—"} />
                      <Row k="Protocol" v={data.ssl.protocol || "—"} mono />
                      <Row k="Valid from" v={data.ssl.validFrom || "—"} mono />
                      <Row k="Valid to" v={data.ssl.validTo || "—"} mono />
                      <Row k="Days until expiry" v={data.ssl.daysUntilExpiry !== null ? String(data.ssl.daysUntilExpiry) : "—"} mono />
                      <Row k="Serial" v={data.ssl.serial || "—"} mono />
                      <div className="col-span-2">
                        <div className="text-muted-foreground text-sm mb-1">Fingerprint (SHA-256)</div>
                        <div className="break-all font-mono text-[10px]">{data.ssl.fingerprint || "—"}</div>
                      </div>
                    </div>
                  ) : (
                    <Unavailable reason={data.ssl?.error || "TLS handshake failed"} />
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="subdomains">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Network className="h-5 w-5 text-neon-blue" /> Discovered Subdomains</CardTitle>
                  <CardDescription>From crt.sh certificate transparency logs · {data.subdomains.length} unique</CardDescription>
                </CardHeader>
                <CardContent>
                  {data.subdomains.length === 0 ? (
                    <Unavailable reason="No subdomains discovered" />
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-96 overflow-y-auto scrollbar-thin">
                      {data.subdomains.map((s) => (
                        <div key={s} className="glass rounded-lg p-2 font-mono text-xs break-all">{s}</div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="headers">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Lock className="h-5 w-5 text-neon-blue" /> Security Headers</CardTitle>
                  <CardDescription>From a live HTTP probe of the target</CardDescription>
                </CardHeader>
                <CardContent>
                  {data.securityHeaders.length === 0 ? (
                    <Unavailable reason="No security headers present (or site unreachable)" />
                  ) : (
                    <div className="space-y-2">
                      {data.securityHeaders.map((h) => (
                        <div key={h.name} className="rounded-lg border border-white/5 bg-white/[0.02] p-3">
                          <div className="font-medium">{h.name}</div>
                          <div className="mt-1 break-all font-mono text-[11px] text-muted-foreground">{h.value}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="tech">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Layers className="h-5 w-5 text-neon-blue" /> Detected Technologies</CardTitle>
                  <CardDescription>Based on response headers and HTML fingerprints</CardDescription>
                </CardHeader>
                <CardContent>
                  {data.technologies.length === 0 ? (
                    <Unavailable reason="No fingerprints matched" />
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {data.technologies.map((t) => (
                        <Badge key={t} variant="purple">{t}</Badge>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {data.warnings.length > 0 && (
            <Card className="mt-4 border-yellow-500/30">
              <CardContent className="pt-6">
                <ul className="space-y-1 text-sm text-yellow-300">
                  {data.warnings.map((w) => (<li key={w}>⚠ {w}</li>))}
                </ul>
              </CardContent>
            </Card>
          )}
        </motion.div>
      )}
    </div>
  );
}

function Row({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <>
      <div className="text-muted-foreground">{k}</div>
      <div className={mono ? "font-mono text-xs" : ""}>{v}</div>
    </>
  );
}
