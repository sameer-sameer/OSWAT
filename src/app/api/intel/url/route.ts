import { NextResponse } from "next/server";
import { analyzeUrl } from "@/lib/intel/url";
import { wrap } from "@/lib/api-wrapper";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { UrlInput } from "@/lib/validators";
import { saveSearch } from "@/lib/intel/save-search";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = wrap("api:intel:url", async (req) => {
  rateLimit(`intel:url:${clientIp(req)}`, limits.intel);
  const { searchParams } = new URL(req.url);
  const raw = searchParams.get("u")?.trim();
  if (!raw) {
    return NextResponse.json(
      { error: "Missing ?u=<url>", code: "invalid_schema" },
      { status: 400 }
    );
  }
  const url = UrlInput.parse(raw);
  const report = await analyzeUrl(url);
  await saveSearch({
    module: "url",
    query: url,
    results: {
      finalUrl: report.finalUrl,
      status: report.status,
      hops: report.redirectChain.length,
      vtConfigured: report.virusTotal.configured,
      urlscanConfigured: report.urlscan.configured,
    },
  });
  return NextResponse.json(report);
});
