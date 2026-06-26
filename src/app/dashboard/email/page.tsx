"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Mail, Loader2, CheckCircle2, Plus, ShieldQuestion } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SourcePill, Unavailable } from "@/components/dashboard/source-pill";
import { StateMessage } from "@/components/dashboard/state-message";
import { ResultCard } from "@/components/dashboard/result-card";
import { emailConfidence, verificationFromConfidence } from "@/lib/intel/confidence";
import { addEntity, recordSearch } from "@/lib/workspace-store";
import { toast } from "@/components/ui/use-toast";
import type { EmailReport } from "@/lib/intel/email";

export default function EmailPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<EmailReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [runAt, setRunAt] = useState<string | null>(null);

  async function runScan() {
    if (!email.trim()) return;
    setLoading(true);
    setData(null);
    setError(null);
    try {
      const res = await fetch(`/api/intel/email?e=${encodeURIComponent(email.trim())}`);
      const json = await res.json();
      if (!res.ok) {
        const detail = json?.code ? `[${json.code}] ${json.error || ""} — ${json.detail || ""}` : json?.error;
        throw new Error(detail || `Lookup failed (HTTP ${res.status})`);
      }
      const safe: EmailReport = {
        ...json,
        sources: Array.isArray(json?.sources) ? json.sources : [],
        warnings: Array.isArray(json?.warnings) ? json.warnings : [],
        mx: Array.isArray(json?.mx) ? json.mx : null,
      };
      setData(safe);
      setRunAt(new Date().toISOString());
      recordSearch("email", email.trim());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function saveToWorkspace() {
    if (!data) return;
    addEntity({
      type: "email",
      value: data.email,
      metadata: { mx: data.mx, spf: !!data.spf, dmarc: !!data.dmarc, gravatar: data.gravatar.exists },
      source: "OSWAT Email Module",
    });
    if (data.domain) {
      addEntity({ type: "domain", value: data.domain, source: "Derived from email" });
    }
    toast({ title: "Saved to workspace", description: `Email "${data.email}" added.` });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Email Intelligence"
        description="DNS-based validation: MX, SPF, DMARC, MTA-STS and Gravatar."
        icon={<Mail className="h-6 w-6" />}
        badge="LIVE"
      />

      <Card>
        <CardHeader>
          <CardTitle>Investigate Email</CardTitle>
          <CardDescription>All checks use public DNS and public Gravatar — no breach databases, no fabricated history.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              type="email"
              placeholder="target@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && runScan()}
              className="flex-1"
            />
            <Button onClick={runScan} disabled={loading || !email.trim()} size="lg">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
              {loading ? "Querying DNS…" : "Run Lookup"}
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
        </CardContent>
      </Card>

      {data && !data.formatValid && (
        <StateMessage
          variant="verification"
          detail="Email syntax is invalid — DNS-based verification skipped."
        />
      )}

      {data && data.formatValid && (data.mx === null || data.mx.length === 0) && (
        <StateMessage
          variant="no_data"
          detail={`No MX records found for ${data.domain || "this domain"}. The address is likely undeliverable.`}
        />
      )}

      {data && runAt && (() => {
        const conf = emailConfidence({
          formatValid: data.formatValid,
          mxCount: data.mx?.length || 0,
          spf: !!data.spf,
          dmarc: !!data.dmarc,
        });
        const verif = verificationFromConfidence(conf);
        return (
          <ResultCard
            title={`Aggregate verification for ${data.email}`}
            subtitle={`MX: ${data.mx?.length || 0} · SPF: ${data.spf ? "yes" : "no"} · DMARC: ${data.dmarc ? "yes" : "no"} · Gravatar: ${data.gravatar.exists === null ? "unknown" : data.gravatar.exists ? "found" : "none"}`}
            sources={data.sources}
            timestamp={runAt}
            confidence={conf}
            verification={verif}
          >
            <div className="text-xs text-muted-foreground">
              Score combines real signals: format validity, MX resolution, SPF presence, DMARC policy.
            </div>
          </ResultCard>
        );
      })()}

      {data && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Validation</CardTitle>
              <CardDescription>From DNS records and format checks</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-sm">
              <Row k="Email" v={data.email} mono />
              <Row k="Local" v={data.local || "—"} mono />
              <Row k="Domain" v={data.domain || "—"} mono />
              <Row k="Format valid" v={data.formatValid ? "Yes" : "No"} badge={data.formatValid ? "success" : "destructive"} />
              <Row k="Disposable domain" v={data.disposable === null ? "—" : data.disposable ? "Yes" : "No"} badge={data.disposable ? "warning" : data.disposable === false ? "success" : undefined} />
              <Row k="Gravatar" v={data.gravatar.exists === null ? "Unknown" : data.gravatar.exists ? "Found" : "Not found"} badge={data.gravatar.exists ? "success" : undefined} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldQuestion className="h-5 w-5 text-neon-blue" /> Email Security Posture
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <PostureRow label="SPF" present={!!data.spf} value={data.spf} />
              <PostureRow label="DMARC" present={!!data.dmarc} value={data.dmarc} />
              <PostureRow label="MTA-STS" present={!!data.mta_sts} value={data.mta_sts} />
              <div className="rounded-lg border border-white/5 bg-white/[0.02] p-3 text-xs text-muted-foreground">
                <strong className="text-foreground">DKIM:</strong> {data.dkimNote}
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle>MX Records</CardTitle>
              <CardDescription>Authoritative mail exchangers for {data.domain || "the domain"}</CardDescription>
            </CardHeader>
            <CardContent>
              {data.mx && data.mx.length > 0 ? (
                <table className="w-full text-sm">
                  <thead className="text-xs uppercase text-muted-foreground">
                    <tr className="border-b border-white/10">
                      <th className="py-2 text-left">Priority</th>
                      <th className="py-2 text-left">Exchange</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.mx.map((mx) => (
                      <tr key={mx.exchange} className="border-b border-white/5">
                        <td className="py-2 font-mono text-xs">{mx.priority}</td>
                        <td className="py-2 font-mono text-xs">{mx.exchange}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <Unavailable reason="No MX records resolved" />
              )}
              <div className="mt-3">
                <SourcePill sources={data.sources} />
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle>Gravatar Lookup</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center gap-4">
              {data.gravatar.exists ? (
                <img src={data.gravatar.url} alt="Gravatar" className="h-20 w-20 rounded-lg ring-1 ring-neon-blue/30" />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-lg bg-white/5 text-xs text-muted-foreground">
                  None
                </div>
              )}
              <div className="space-y-1 text-xs">
                <div className="text-muted-foreground">MD5 Hash</div>
                <div className="font-mono break-all">{data.gravatar.hash}</div>
              </div>
            </CardContent>
          </Card>

          {data.warnings.length > 0 && (
            <Card className="lg:col-span-3 border-yellow-500/30">
              <CardHeader>
                <CardTitle className="text-yellow-300 text-base">Warnings</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1 text-sm text-yellow-300">
                  {data.warnings.map((w) => (
                    <li key={w}>⚠ {w}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </motion.div>
      )}
    </div>
  );
}

function PostureRow({ label, present, value }: { label: string; present: boolean; value: string | null }) {
  return (
    <div className="rounded-lg border border-white/5 bg-white/[0.02] p-3">
      <div className="flex items-center justify-between">
        <span className="font-medium">{label}</span>
        {present ? (
          <Badge variant="success"><CheckCircle2 className="mr-1 h-3 w-3" /> Present</Badge>
        ) : (
          <Badge variant="warning">Missing</Badge>
        )}
      </div>
      {value && (
        <div className="mt-2 break-all rounded bg-black/40 p-2 font-mono text-[10px] text-muted-foreground">
          {value}
        </div>
      )}
    </div>
  );
}

function Row({
  k,
  v,
  mono,
  badge,
}: {
  k: string;
  v: string;
  mono?: boolean;
  badge?: "success" | "destructive" | "warning";
}) {
  return (
    <>
      <div className="text-muted-foreground">{k}</div>
      <div className={mono ? "font-mono text-xs" : ""}>
        {badge ? <Badge variant={badge}>{v}</Badge> : v}
      </div>
    </>
  );
}
