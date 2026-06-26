import { NextResponse } from "next/server";
import { wrap } from "@/lib/api-wrapper";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { HashInput } from "@/lib/validators";
import { saveSearch } from "@/lib/intel/save-search";
import { mbHashLookup } from "@/lib/intel/sources/malwarebazaar";
import { vtFileHash } from "@/lib/intel/sources/virustotal";
import { hybridAnalysisHash } from "@/lib/intel/sources/hybrid-analysis";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = wrap("api:intel:hash", async (req) => {
  rateLimit(`intel:hash:${clientIp(req)}`, limits.intel);
  const { searchParams } = new URL(req.url);
  const raw = searchParams.get("h")?.trim();
  if (!raw) {
    return NextResponse.json(
      { error: "Provide ?h=<md5|sha1|sha256>", code: "invalid_schema" },
      { status: 400 }
    );
  }
  const hash = HashInput.parse(raw);
  const [mb, vt, ha] = await Promise.all([
    mbHashLookup(hash),
    vtFileHash(hash),
    hybridAnalysisHash(hash),
  ]);
  const sources: string[] = [];
  if (mb && !mb.warning) sources.push(mb.source);
  if (vt?.configured && !vt.warning) sources.push(vt.source);
  if (ha?.configured && !ha.warning) sources.push(ha.source);
  await saveSearch({
    module: "hash",
    query: hash,
    results: {
      mbFound: !!mb && !mb.warning,
      vtMalicious: (vt as any)?.data?.attributes?.last_analysis_stats?.malicious ?? null,
    },
  });
  return NextResponse.json({
    hash,
    malwarebazaar: mb,
    virustotal: vt,
    hybrid_analysis: ha,
    sources,
    fetchedAt: new Date().toISOString(),
  });
});
