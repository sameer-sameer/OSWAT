import { NextResponse } from "next/server";
import { analyzeEmail } from "@/lib/intel/email";
import { wrap } from "@/lib/api-wrapper";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { EmailQuery } from "@/lib/validators";
import { saveSearch } from "@/lib/intel/save-search";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = wrap("api:intel:email", async (req) => {
  rateLimit(`intel:email:${clientIp(req)}`, limits.intel);
  const { searchParams } = new URL(req.url);
  const raw = searchParams.get("e")?.trim();
  if (!raw) {
    return NextResponse.json(
      { error: "Missing ?e=email", code: "invalid_schema" },
      { status: 400 }
    );
  }
  const email = EmailQuery.parse(raw);
  const report = await analyzeEmail(email);
  await saveSearch({
    module: "email",
    query: email,
    results: {
      mx: report.mx?.length ?? 0,
      breaches: report.breaches?.records?.length ?? 0,
      disposable: report.disposable,
      reputation: report.reputation?.reputation ?? null,
    },
  });
  return NextResponse.json(report);
});
