"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Brain, Sparkles, Loader2, Bot, FileText, Database, Cpu,
  Shield, Network, TrendingUp, Download,
} from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { StateMessage } from "@/components/dashboard/state-message";
import { getWorkspace } from "@/lib/workspace-store";
import type { Entity } from "@/lib/intel/analyzer";

interface InvestigationReport {
  executiveSummary: string;
  technicalSummary: string;
  nextSteps: string[];
  iocs: { type: string; value: string; source?: string }[];
  links: { type: string; from: string; to: string; weight: number; rationale: string; source: string }[];
  risk: {
    score: number;
    level: "minimal" | "low" | "medium" | "high" | "critical";
    signals: { value: number; label: string; rationale: string; source: string }[];
    ratedAt: string;
  };
  citedSources: string[];
  engine: { provider: string; model: string };
  generatedAt: string;
  warnings: string[];
}

interface LlmConfig { provider: string; model: string; configured: boolean }

const RISK_COLORS: Record<string, string> = {
  critical: "text-red-400 bg-red-500/10 ring-red-500/30",
  high:     "text-orange-400 bg-orange-500/10 ring-orange-500/30",
  medium:   "text-yellow-400 bg-yellow-500/10 ring-yellow-500/30",
  low:      "text-blue-400 bg-blue-500/10 ring-blue-500/30",
  minimal:  "text-green-400 bg-green-500/10 ring-green-500/30",
};

export default function AssistantPage() {
  const [entities, setEntities] = useState<Entity[]>([]);
  const [report, setReport] = useState<InvestigationReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useLlm, setUseLlm] = useState(false);
  const [llm, setLlm] = useState<LlmConfig | null>(null);

  function refresh() { setEntities(getWorkspace().entities); }
  useEffect(() => {
    refresh();
    const handler = () => refresh();
    window.addEventListener("oswat:workspace-update", handler);
    return () => window.removeEventListener("oswat:workspace-update", handler);
  }, []);

  useEffect(() => {
    fetch("/api/intel/llm").then((r) => r.json()).then((d) => setLlm(d)).catch(() => setLlm(null));
  }, []);

  async function analyze() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/intel/llm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entities, useLlm }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Analysis failed");
      setReport(json);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function exportDocx() {
    const res = await fetch("/api/intel/report/docx", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entities,
        useLlm,
        title: "OSWAT Investigation Report",
        classification: "INTERNAL",
        analyst: "operator",
      }),
    });
    if (!res.ok) {
      setError(`DOCX export failed (HTTP ${res.status})`);
      return;
    }
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `OSWAT-investigation-${new Date().toISOString().split("T")[0]}.docx`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Investigation Assistant"
        description="Rule-based correlation + risk engine over your real workspace. Optional LLM analyst for narrative synthesis."
        icon={<Brain className="h-6 w-6" />}
        badge="ANALYST"
      >
        <Button onClick={analyze} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {loading ? "Analyzing…" : entities.length === 0 ? "Analyze (empty)" : `Analyze ${entities.length}`}
        </Button>
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Cpu className="h-4 w-4 text-neon-blue" /> Analyst engine
          </CardTitle>
          <CardDescription>
            Always runs the deterministic rule engine over your evidence. Optionally enriches the narrative via an LLM.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">LLM provider:</span>
                {llm?.configured ? (
                  <Badge variant="success">{llm.provider} · {llm.model}</Badge>
                ) : (
                  <Badge variant="outline">none configured</Badge>
                )}
              </div>
              {!llm?.configured && (
                <div className="mt-1 text-xs text-muted-foreground">
                  Set <code className="rounded bg-white/5 px-1">OPENAI_API_KEY</code> or
                  <code className="ml-1 rounded bg-white/5 px-1">ANTHROPIC_API_KEY</code> to enable.
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Use LLM narrative</span>
              <Switch checked={useLlm} onCheckedChange={setUseLlm} disabled={!llm?.configured} />
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <StateMessage variant="unavailable" detail={error} onRetry={analyze} retrying={loading} />
      )}

      {!report && !error && (
        entities.length === 0 ? (
          <StateMessage
            variant="empty"
            detail="Save evidence from the intel modules first, then click Analyze."
          />
        ) : (
          <StateMessage
            variant="empty"
            detail={`Ready to analyze ${entities.length} entities — click Analyze.`}
          />
        )
      )}

      {report && (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="h-4 w-4 text-neon-blue" /> Executive Summary
                </CardTitle>
                <CardDescription>For non-technical readers · generated by {report.engine.provider}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{report.executiveSummary}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Shield className="h-4 w-4 text-neon-blue" /> Risk Score
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className={`rounded-xl ring-1 px-4 py-5 text-center ${RISK_COLORS[report.risk.level]}`}>
                  <div className="text-3xl font-bold">{report.risk.score}<span className="text-base text-muted-foreground">/100</span></div>
                  <div className="mt-1 text-xs uppercase tracking-[0.2em]">{report.risk.level}</div>
                </div>
                <div className="mt-3 text-xs text-muted-foreground">
                  {report.risk.signals.length} signal(s) contributed.
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Technical Summary</CardTitle>
              <CardDescription>Per-signal evidence with sources cited</CardDescription>
            </CardHeader>
            <CardContent>
              <pre className="whitespace-pre-wrap break-words rounded-lg border border-white/5 bg-black/30 p-3 text-xs leading-relaxed font-mono">
                {report.technicalSummary}
              </pre>
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2"><TrendingUp className="h-4 w-4 text-neon-blue" /> Recommended Next Steps</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="list-decimal pl-5 space-y-1 text-sm">
                  {report.nextSteps.map((s, i) => <li key={i}>{s}</li>)}
                </ol>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2"><Network className="h-4 w-4 text-neon-blue" /> Relationships ({report.links.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {report.links.length === 0 ? (
                  <div className="text-xs text-muted-foreground">No cross-entity links inferred.</div>
                ) : (
                  <div className="space-y-2">
                    {report.links.map((l, i) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, y: 2 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.02 }}
                        className="rounded-lg border border-white/5 bg-white/[0.02] p-2 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <Badge variant="purple" className="text-[9px]">{l.type}</Badge>
                          <span className="text-muted-foreground">{Math.round(l.weight * 100)}%</span>
                        </div>
                        <div className="mt-1">{l.rationale}</div>
                        <div className="mt-0.5 text-[10px] text-muted-foreground">source: {l.source}</div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Indicators of Compromise</CardTitle>
                  <CardDescription>Extracted from your real evidence — ready for sharing</CardDescription>
                </div>
                <Button variant="glass" size="sm" onClick={exportDocx} disabled={entities.length === 0}>
                  <Download className="h-3 w-3" /> Export DOCX
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {report.iocs.length === 0 ? (
                <StateMessage variant="no_data" detail="No IOC-class entities in this investigation." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-xs uppercase text-muted-foreground">
                      <tr className="border-b border-white/10">
                        <th className="py-2 text-left">Type</th>
                        <th className="py-2 text-left">Indicator</th>
                        <th className="py-2 text-left">Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.iocs.map((i, idx) => (
                        <tr key={idx} className="border-b border-white/5">
                          <td className="py-2"><Badge variant="default">{i.type}</Badge></td>
                          <td className="py-2 font-mono text-xs break-all">{i.value}</td>
                          <td className="py-2 text-xs text-muted-foreground">{i.source || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          {report.risk.signals.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Risk signals</CardTitle>
                <CardDescription>Each carries its own source attribution</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm">
                  {report.risk.signals.map((s, i) => (
                    <div key={i} className="rounded-lg border border-white/5 bg-white/[0.02] p-3">
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{s.label}</span>
                        <Badge variant="warning">+{s.value}</Badge>
                      </div>
                      <div className="mt-1 text-xs">{s.rationale}</div>
                      <div className="mt-0.5 text-[10px] text-muted-foreground">source: {s.source}</div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><Database className="h-4 w-4 text-neon-blue" /> Cited sources</CardTitle>
            </CardHeader>
            <CardContent>
              {report.citedSources.length === 0 ? (
                <div className="text-xs text-muted-foreground">None.</div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {report.citedSources.map((s) => (
                    <Badge key={s} variant="outline" className="text-[10px] font-mono">{s}</Badge>
                  ))}
                </div>
              )}
              <div className="mt-3 text-[10px] text-muted-foreground">
                Engine: {report.engine.provider} · {report.engine.model} · generated {new Date(report.generatedAt).toLocaleString()}
              </div>
              {report.warnings.length > 0 && (
                <div className="mt-3 space-y-1">
                  {report.warnings.map((w, i) => (
                    <div key={i} className="text-xs text-yellow-300">⚠ {w}</div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6 flex flex-wrap gap-2">
              <Link href="/dashboard/reports"><Button variant="glass" size="sm"><FileText className="h-3 w-3" /> Open Report Generator</Button></Link>
              <Link href="/dashboard/workspace"><Button variant="glass" size="sm"><Bot className="h-3 w-3" /> Manage Workspace</Button></Link>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
