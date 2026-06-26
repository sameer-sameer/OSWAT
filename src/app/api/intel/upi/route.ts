import { NextResponse } from "next/server";
import { analyzeUpi } from "@/lib/intel/upi";
import { UpiInput } from "@/lib/validators";
import { wrap } from "@/lib/api-wrapper";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { saveSearch } from "@/lib/intel/save-search";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = wrap("api:intel:upi", async (req) => {
  rateLimit(`intel:upi:${clientIp(req)}`, limits.intel);
  const { searchParams } = new URL(req.url);
  const raw = searchParams.get("v")?.trim();
  if (!raw) {
    return NextResponse.json(
      { error: "Missing ?v=<vpa>", code: "invalid_schema" },
      { status: 400 }
    );
  }
  const vpa = UpiInput.parse(raw);
  const report = analyzeUpi(vpa);
  await saveSearch({
    module: "upi",
    query: vpa,
    results: { valid: report.valid, psp: report.psp, category: report.category },
  });
  return NextResponse.json(report);
});
