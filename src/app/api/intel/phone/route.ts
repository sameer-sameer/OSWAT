import { NextResponse } from "next/server";
import { analyzePhone } from "@/lib/intel/phone";
import { wrap } from "@/lib/api-wrapper";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { PhoneInput, PhoneCountryHint } from "@/lib/validators";
import { saveSearch } from "@/lib/intel/save-search";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = wrap("api:intel:phone", async (req) => {
  rateLimit(`intel:phone:${clientIp(req)}`, limits.intel);
  const { searchParams } = new URL(req.url);
  const rawPhone = searchParams.get("p")?.trim();
  const rawCountry = searchParams.get("c")?.trim() || undefined;
  if (!rawPhone) {
    return NextResponse.json(
      { error: "Missing ?p=phone (E.164 format, e.g. +14155552671)", code: "invalid_schema" },
      { status: 400 }
    );
  }
  const phone = PhoneInput.parse(rawPhone);
  const country = PhoneCountryHint.parse(rawCountry);
  const report = await analyzePhone(phone, country);
  await saveSearch({
    module: "phone",
    query: phone,
    results: {
      valid: report.valid,
      country: report.country,
      carrier: report.carrier,
      lineType: report.lineType,
    },
  });
  return NextResponse.json(report);
});
