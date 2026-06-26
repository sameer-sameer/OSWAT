import { NextResponse } from "next/server";
import { analyzeEvidence, type Entity } from "@/lib/intel/analyzer";
import { wrap } from "@/lib/api-wrapper";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = wrap("api:intel:analyze", async (req) => {
  rateLimit(`intel:analyze:${clientIp(req)}`, limits.intel);
  const body = (await req.json()) as { entities?: Entity[] };
  const entities = Array.isArray(body.entities) ? body.entities : [];
  const result = analyzeEvidence(entities);
  return NextResponse.json({
    ...result,
    analyzedAt: new Date().toISOString(),
    engine: "OSWAT local rule-based analyzer (no external API)",
  });
});
