import { NextResponse } from "next/server";
import { wrap } from "@/lib/api-wrapper";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { generateInvestigationReport } from "@/lib/intel/analyst";
import type { Entity } from "@/lib/intel/analyzer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function csvEscape(s: any): string {
  if (s === null || s === undefined) return "";
  const str = typeof s === "string" ? s : JSON.stringify(s);
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

function toRows(report: any, entities: Entity[]): string[] {
  const rows: string[] = [];
  rows.push("section,key,value,source");
  rows.push(`meta,generated_at,${csvEscape(report.generatedAt)},`);
  rows.push(`meta,engine,${csvEscape(report.engine.provider + " / " + report.engine.model)},`);
  rows.push(`meta,risk_score,${report.risk.score},`);
  rows.push(`meta,risk_level,${csvEscape(report.risk.level)},`);

  for (const e of entities) {
    rows.push(`entity,${csvEscape(e.type)},${csvEscape(e.value)},${csvEscape(e.source || "")}`);
  }
  for (const i of report.iocs) {
    rows.push(`ioc,${csvEscape(i.type)},${csvEscape(i.value)},${csvEscape(i.source || "")}`);
  }
  for (const l of report.links) {
    rows.push(`link,${csvEscape(l.type)},${csvEscape(l.from + " -> " + l.to + " (" + Math.round(l.weight * 100) + "%)")},${csvEscape(l.source)}`);
  }
  for (const s of report.risk.signals) {
    rows.push(`risk_signal,${csvEscape(s.label)},${csvEscape(s.rationale + " (+" + s.value + ")")},${csvEscape(s.source)}`);
  }
  for (const s of report.nextSteps) {
    rows.push(`next_step,,${csvEscape(s)},`);
  }
  for (const s of report.citedSources) {
    rows.push(`source,,${csvEscape(s)},`);
  }
  return rows;
}

export const POST = wrap("api:intel:report:csv", async (req) => {
  rateLimit(`intel:report:${clientIp(req)}`, limits.intel);
  const body = (await req.json()) as { entities?: Entity[]; useLlm?: boolean; title?: string };
  const entities = Array.isArray(body.entities) ? body.entities : [];
  const report = await generateInvestigationReport(entities, { enrichWithLlm: !!body.useLlm });
  const csv = toRows(report, entities).join("\n");
  const filename = `OSWAT-${(body.title || "investigation").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${new Date().toISOString().split("T")[0]}.csv`;
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
});
