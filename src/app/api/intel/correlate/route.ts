import { NextResponse } from "next/server";
import { correlate, summarizeCorrelation } from "@/lib/intel/correlation";
import { scoreEntities } from "@/lib/intel/risk";
import type { Entity } from "@/lib/intel/analyzer";
import { wrap } from "@/lib/api-wrapper";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = wrap("api:intel:correlate", async (req) => {
  rateLimit(`intel:correlate:${clientIp(req)}`, limits.intel);
  const body = (await req.json()) as { entities?: Entity[] };
  const entities = Array.isArray(body.entities) ? body.entities : [];
  const links = correlate(entities);
  const summary = summarizeCorrelation(entities, links);
  const risk = scoreEntities(entities);
  return NextResponse.json({
    links,
    summary,
    risk,
    correlatedAt: new Date().toISOString(),
    engine: "OSWAT correlation v1",
  });
});
