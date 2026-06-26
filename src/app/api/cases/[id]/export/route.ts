import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { wrap } from "@/lib/api-wrapper";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "";
  const headers = Array.from(
    rows.reduce((s, r) => {
      Object.keys(r).forEach((k) => s.add(k));
      return s;
    }, new Set<string>())
  );
  const esc = (v: unknown) => {
    if (v == null) return "";
    const s = typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(","), ...rows.map((r) => headers.map((h) => esc(r[h])).join(","))].join("\n");
}

export const GET = wrap("api:cases:export", async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  rateLimit(`case:export:${user.userId}:${clientIp(req)}`, limits.intel);
  const url = new URL(req.url);
  const format = (url.searchParams.get("format") || "json").toLowerCase();

  const row = await prisma.case.findUnique({
    where: { id },
    include: { entities: true, notes: true, evidence: true, events: true },
  });
  if (!row || row.userId !== user.userId) {
    return NextResponse.json({ error: "Not found", code: "not_found" }, { status: 404 });
  }

  if (format === "csv") {
    const csv = toCsv(
      row.entities.map((e) => ({
        id: e.id,
        type: e.type,
        value: e.value,
        confidence: e.confidence,
        riskScore: e.riskScore,
        source: e.source,
        createdAt: e.createdAt.toISOString(),
      }))
    );
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="case-${id}-entities.csv"`,
      },
    });
  }

  return new NextResponse(JSON.stringify(row, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="case-${id}.json"`,
    },
  });
});
