"use client";

import { useEffect, useState, useCallback } from "react";
import { FileText, Download, FileCheck, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { StateMessage } from "@/components/dashboard/state-message";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/use-toast";

// Match DB shape (Entity has `addedAt` derived from createdAt for analyzer compatibility).
interface CaseSummary {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  status: string;
  updatedAt: string;
  _count: { entities: number; notes: number; evidence: number };
}
interface DbEntity {
  id: string;
  caseId: string;
  type: string;
  value: string;
  source: string | null;
  metadata: any;
  confidence: number;
  riskScore: number;
  tags: string[];
  notes: string | null;
  createdAt: string;
}
interface DbNote { id: string; body: string; createdAt: string; }
interface DbTimeline { id: string; label: string; detail: string | null; occurredAt: string; source: string; }
interface CaseDetail extends CaseSummary {
  entities: DbEntity[];
  notes: DbNote[];
  events: DbTimeline[];
}

// Convert DB Entity into the shape consumed by /api/intel/analyze + /api/intel/report/*
function dbEntityToAnalyzer(e: DbEntity) {
  return {
    type: e.type,
    value: e.value,
    source: e.source ?? undefined,
    metadata: e.metadata ?? undefined,
    addedAt: e.createdAt,
    tags: e.tags,
    notes: e.notes ?? undefined,
  };
}

export default function ReportsPage() {
  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [detail, setDetail] = useState<CaseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [authIssue, setAuthIssue] = useState<string | null>(null);

  const [title, setTitle] = useState("OSWAT Investigation Report");
  const [summary, setSummary] = useState("");
  const [classification, setClassification] = useState("INTERNAL");
  const [analyst, setAnalyst] = useState("");
  const [findings, setFindings] = useState<{ category: string; text: string }[]>([]);
  const [exporting, setExporting] = useState(false);

  const loadCases = useCallback(async () => {
    setLoading(true);
    setAuthIssue(null);
    try {
      const res = await fetch("/api/cases", { credentials: "include" });
      if (res.status === 401) { setAuthIssue("Sign in to load cases."); return; }
      if (res.status === 503) { setAuthIssue("Database unavailable — start Postgres."); return; }
      if (!res.ok) throw new Error((await res.json()).error || `HTTP ${res.status}`);
      const data = await res.json();
      setCases(data.cases);
      setSelectedId((prev) => prev || (data.cases[0]?.id ?? ""));
    } catch (e: any) {
      toast({ title: "Load cases failed", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, []);
  const loadDetail = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/cases/${id}`, { credentials: "include" });
      if (!res.ok) throw new Error((await res.json()).error || `HTTP ${res.status}`);
      const data = await res.json();
      setDetail(data.case);
      if (data.case) {
        setTitle((prev) =>
          !prev || prev === "OSWAT Investigation Report" ? `OSWAT Report — ${data.case.title}` : prev
        );
      }
    } catch (e: any) {
      toast({ title: "Load detail failed", description: e.message, variant: "destructive" });
    }
  }, []);
  useEffect(() => { loadCases(); }, [loadCases]);
  useEffect(() => { if (selectedId) loadDetail(selectedId); }, [selectedId, loadDetail]);

  const entities = detail?.entities ?? [];
  const stats = entities.reduce(
    (a, e) => { a[e.type] = (a[e.type] || 0) + 1; return a; },
    {} as Record<string, number>
  );

  async function runAnalysis() {
    if (entities.length === 0) return;
    const res = await fetch("/api/intel/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entities: entities.map(dbEntityToAnalyzer) }),
    });
    const json = await res.json();
    setFindings(json.findings || []);
    toast({ title: "Analysis complete", description: `${(json.findings || []).length} findings.` });
  }

  async function exportPDF() {
    if (entities.length === 0) {
      toast({ title: "Nothing to report", description: "Pick a case with entities.", variant: "destructive" });
      return;
    }
    setExporting(true);
    try {
      const { jsPDF } = await import("jspdf");
      const autoTableMod = await import("jspdf-autotable");
      const autoTable: any = (autoTableMod as any).default ?? (autoTableMod as any);

      const doc = new jsPDF();
      doc.setFillColor(11, 18, 32);
      doc.rect(0, 0, 210, 297, "F");
      doc.setTextColor(0, 212, 255);
      doc.setFontSize(22);
      doc.text("OSWAT", 14, 22);
      doc.setFontSize(9);
      doc.setTextColor(150, 160, 180);
      doc.text("Open Source Web Analysis & Threat Intelligence Platform", 14, 28);
      doc.setDrawColor(0, 212, 255);
      doc.line(14, 32, 196, 32);

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.text(title, 14, 44);
      doc.setFontSize(9);
      doc.setTextColor(200, 200, 220);
      doc.text(`Classification: ${classification}`, 14, 52);
      doc.text(`Analyst: ${analyst || "anonymous"}`, 14, 58);
      doc.text(`Case: ${detail?.title ?? "—"} (${detail?.id.slice(0, 8) ?? "—"})`, 14, 64);
      doc.text(`Generated: ${new Date().toISOString()}`, 14, 70);
      doc.text(`Entities: ${entities.length} · Notes: ${detail?.notes.length ?? 0} · Events: ${detail?.events.length ?? 0}`, 14, 76);

      doc.setTextColor(0, 212, 255);
      doc.setFontSize(12);
      doc.text("Executive Summary", 14, 88);
      doc.setTextColor(220, 220, 230);
      doc.setFontSize(10);
      doc.text(doc.splitTextToSize(summary || "(none provided)", 180), 14, 96);

      let cursor = 130;
      doc.setTextColor(0, 212, 255);
      doc.setFontSize(12);
      doc.text("Analyst Findings", 14, cursor);
      cursor += 6;
      doc.setTextColor(220, 220, 230);
      doc.setFontSize(9);
      (findings.length ? findings : [{ category: "summary", text: "Run rule-based analysis to generate findings." }]).forEach((f) => {
        const block = `[${f.category.toUpperCase()}] ${f.text}`;
        const lines = doc.splitTextToSize(block, 180);
        if (cursor + lines.length * 4 > 270) { doc.addPage(); doc.setFillColor(11, 18, 32); doc.rect(0, 0, 210, 297, "F"); cursor = 20; }
        doc.text(lines, 14, cursor);
        cursor += lines.length * 4 + 2;
      });

      autoTable(doc, {
        startY: cursor + 4,
        head: [["Type", "Value", "Source", "Risk", "Created"]],
        body: entities.map((e) => [
          e.type,
          e.value.length > 60 ? e.value.slice(0, 60) + "…" : e.value,
          e.source || "—",
          String(e.riskScore),
          new Date(e.createdAt).toLocaleDateString(),
        ]),
        styles: { fillColor: [11, 18, 32], textColor: [220, 220, 230], fontSize: 8 },
        headStyles: { fillColor: [0, 80, 110], textColor: [0, 212, 255] },
        alternateRowStyles: { fillColor: [16, 24, 40] },
        margin: { left: 14, right: 14 },
      });

      if (detail?.events && detail.events.length > 0) {
        autoTable(doc, {
          head: [["Occurred", "Label", "Source", "Detail"]],
          body: detail.events.slice(0, 50).map((ev) => [
            new Date(ev.occurredAt).toLocaleString(),
            ev.label,
            ev.source,
            ev.detail?.slice(0, 80) ?? "",
          ]),
          styles: { fillColor: [11, 18, 32], textColor: [220, 220, 230], fontSize: 7 },
          headStyles: { fillColor: [0, 80, 110], textColor: [0, 212, 255] },
          alternateRowStyles: { fillColor: [16, 24, 40] },
          margin: { left: 14, right: 14 },
        });
      }

      const pageCount = doc.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setTextColor(100, 110, 140);
        doc.setFontSize(7);
        doc.text(
          `OSWAT · Case ${detail?.id ?? ""} · page ${i} of ${pageCount}`,
          14, 290
        );
      }

      const filename = `OSWAT-${(detail?.title ?? title).replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${new Date().toISOString().split("T")[0]}.pdf`;
      doc.save(filename);
      toast({ title: "Report exported", description: filename });
    } catch (e: any) {
      toast({ title: "Export failed", description: e.message, variant: "destructive" });
    } finally {
      setExporting(false);
    }
  }

  async function exportFormat(format: "json" | "csv") {
    if (entities.length === 0) return;
    setExporting(true);
    try {
      const res = await fetch(`/api/intel/report/${format}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entities: entities.map(dbEntityToAnalyzer),
          title,
          useLlm: false,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const filename = `OSWAT-${(detail?.title ?? title).replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${new Date().toISOString().split("T")[0]}.${format}`;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
      toast({ title: `${format.toUpperCase()} exported`, description: filename });
    } catch (e: any) {
      toast({ title: `${format.toUpperCase()} export failed`, description: e.message, variant: "destructive" });
    } finally {
      setExporting(false);
    }
  }

  async function exportDocx() {
    if (entities.length === 0) return;
    setExporting(true);
    try {
      const res = await fetch("/api/intel/report/docx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entities: entities.map(dbEntityToAnalyzer),
          title,
          classification,
          analyst,
          useLlm: false,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const filename = `OSWAT-${(detail?.title ?? title).replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${new Date().toISOString().split("T")[0]}.docx`;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
      toast({ title: "DOCX exported", description: filename });
    } catch (e: any) {
      toast({ title: "DOCX export failed", description: e.message, variant: "destructive" });
    } finally {
      setExporting(false);
    }
  }

  if (authIssue) {
    return (
      <div className="space-y-6">
        <PageHeader title="Report Generator" description="DB-backed reports — pull from /api/cases." icon={<FileText className="h-6 w-6" />} />
        <StateMessage variant="unavailable" detail={authIssue} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Report Generator"
        description="Compose investigation reports from real database cases. Pulls from /api/cases."
        icon={<FileText className="h-6 w-6" />}
      />

      <Card>
        <CardHeader>
          <CardTitle>Source case</CardTitle>
          <CardDescription>Reports are generated from a selected DB case (Postgres).</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading cases…</div>
          ) : cases.length === 0 ? (
            <StateMessage variant="empty" detail="No cases yet — create one in the workspace." />
          ) : (
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full rounded-md border border-white/10 bg-background/40 px-3 py-2 text-sm"
            >
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c._count.entities} entities) — {c.priority}
                </option>
              ))}
            </select>
          )}
        </CardContent>
      </Card>

      {entities.length === 0 && cases.length > 0 && (
        <StateMessage variant="empty" detail="Selected case has no entities yet. Add some in the workspace first." />
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Report Metadata</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Analyst</Label>
                <Input value={analyst} onChange={(e) => setAnalyst(e.target.value)} placeholder="Your callsign" />
              </div>
              <div className="space-y-2">
                <Label>Classification</Label>
                <div className="flex flex-wrap gap-2">
                  {["INTERNAL", "TLP:AMBER", "TLP:GREEN", "CONFIDENTIAL"].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setClassification(c)}
                      className={`rounded-md px-3 py-1.5 text-xs ${classification === c ? "bg-neon-blue text-background" : "bg-white/5 text-muted-foreground"}`}
                    >{c}</button>
                  ))}
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Executive Summary</Label>
              <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="High-level overview…" rows={5} />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="glass" onClick={runAnalysis} disabled={entities.length === 0}>
                <FileCheck className="h-4 w-4" /> Run analysis
              </Button>
              <Button onClick={exportPDF} disabled={exporting || entities.length === 0}>
                <Download className="h-4 w-4" /> {exporting ? "Building…" : "Export PDF"}
              </Button>
              <Button variant="glass" onClick={exportDocx} disabled={exporting || entities.length === 0}>
                <Download className="h-4 w-4" /> DOCX
              </Button>
              <Button variant="glass" onClick={() => exportFormat("json")} disabled={exporting || entities.length === 0}>
                <Download className="h-4 w-4" /> JSON
              </Button>
              <Button variant="glass" onClick={() => exportFormat("csv")} disabled={exporting || entities.length === 0}>
                <Download className="h-4 w-4" /> CSV
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Case snapshot</CardTitle>
            <CardDescription>Data sourced from Postgres via /api/cases</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row k="Case" v={detail?.title ?? "—"} />
            <Row k="Entities" v={String(entities.length)} />
            <Row k="Notes" v={String(detail?.notes.length ?? 0)} />
            <Row k="Timeline events" v={String(detail?.events.length ?? 0)} />
            <div className="pt-2">
              <div className="text-xs text-muted-foreground mb-1">Breakdown</div>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(stats).map(([t, n]) => (
                  <Badge key={t} variant="default" className="text-[10px]">{n} {t}</Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {findings.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Findings Preview</CardTitle>
            <CardDescription>Will be embedded in the exported PDF/DOCX</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {findings.map((f, i) => (
              <div key={i} className="rounded-lg border border-white/5 bg-white/[0.02] p-3 text-sm">
                <Badge variant="outline" className="mr-2 text-[10px]">{f.category}</Badge>
                {f.text}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between border-b border-white/5 pb-1">
      <span className="text-xs text-muted-foreground">{k}</span>
      <span className="font-mono text-xs">{v}</span>
    </div>
  );
}
