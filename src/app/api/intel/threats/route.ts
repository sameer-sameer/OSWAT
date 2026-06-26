import { NextResponse } from "next/server";
import {
  fetchOtxPulses,
  fetchUrlhausRecent,
  fetchMalwareBazaarRecent,
} from "@/lib/intel/threats";
import { wrap } from "@/lib/api-wrapper";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const revalidate = 600;

export const GET = wrap("api:intel:threats", async (req) => {
  rateLimit(`intel:threats:${clientIp(req)}`, limits.intel);
  const [urlhaus, otx, mb] = await Promise.all([
    fetchUrlhausRecent(),
    fetchOtxPulses(),
    fetchMalwareBazaarRecent(),
  ]);
  const combined = [...urlhaus.records, ...otx.records, ...mb.records];
  return NextResponse.json({
    fetchedAt: new Date().toISOString(),
    sources: [urlhaus, otx, mb].map((s) => ({
      source: s.source,
      records: s.records.length,
      error: s.error,
    })),
    records: combined,
  });
});
