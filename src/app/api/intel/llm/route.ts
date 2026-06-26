import { NextResponse } from "next/server";
import { generateInvestigationReport } from "@/lib/intel/analyst";
import { llmConfig } from "@/lib/intel/llm";
import type { Entity } from "@/lib/intel/analyzer";
import { wrap } from "@/lib/api-wrapper";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = wrap("api:intel:llm", async (req) => {
  rateLimit(`intel:llm:${clientIp(req)}`, limits.expensive);
  const body = (await req.json()) as { entities?: Entity[]; useLlm?: boolean };
  const entities = Array.isArray(body.entities) ? body.entities : [];
  const report = await generateInvestigationReport(entities, { enrichWithLlm: !!body.useLlm });
  return NextResponse.json(report);
});

export const GET = wrap("api:intel:llm:config", async () => {
  const cfg = llmConfig();
  return NextResponse.json(cfg);
});
