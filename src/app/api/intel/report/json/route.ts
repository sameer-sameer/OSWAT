import { NextResponse } from "next/server";
import { wrap } from "@/lib/api-wrapper";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { generateInvestigationReport } from "@/lib/intel/analyst";
import type { Entity } from "@/lib/intel/analyzer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = wrap("api:intel:report:json", async (req) => {
  rateLimit(`intel:report:${clientIp(req)}`, limits.intel);
  const body = (await req.json()) as { entities?: Entity[]; useLlm?: boolean; title?: string };
  const entities = Array.isArray(body.entities) ? body.entities : [];
  const report = await generateInvestigationReport(entities, { enrichWithLlm: !!body.useLlm });
  const json = JSON.stringify({ title: body.title || "OSWAT Investigation", entities, report }, null, 2);
  const filename = `OSWAT-${(body.title || "investigation").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${new Date().toISOString().split("T")[0]}.json`;
  return new NextResponse(json, {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
});
