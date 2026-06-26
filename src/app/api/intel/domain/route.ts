import { NextResponse } from "next/server";
import { analyzeDomain } from "@/lib/intel/domain";
import { wrap } from "@/lib/api-wrapper";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { DomainInput } from "@/lib/validators";
import { saveSearch } from "@/lib/intel/save-search";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = wrap("api:intel:domain", async (req) => {
  rateLimit(`intel:domain:${clientIp(req)}`, limits.intel);
  const { searchParams } = new URL(req.url);
  const raw = searchParams.get("d")?.trim().replace(/^https?:\/\//, "");
  if (!raw) {
    return NextResponse.json(
      { error: "Missing ?d=domain", code: "invalid_schema" },
      { status: 400 }
    );
  }
  const domain = DomainInput.parse(raw);
  const report = await analyzeDomain(domain);
  await saveSearch({
    module: "domain",
    query: domain,
    results: {
      dnsRecords: report.dns?.length ?? 0,
      subdomains: report.subdomains?.length ?? 0,
      sslValidTo: report.ssl?.validTo ?? null,
    },
  });
  return NextResponse.json(report);
});
