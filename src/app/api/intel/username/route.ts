import { NextResponse } from "next/server";
import { enumerateUsername } from "@/lib/intel/username";
import { wrap } from "@/lib/api-wrapper";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { UsernameInput } from "@/lib/validators";
import { saveSearch } from "@/lib/intel/save-search";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = wrap("api:intel:username", async (req) => {
  rateLimit(`intel:username:${clientIp(req)}`, limits.expensive);
  const { searchParams } = new URL(req.url);
  const raw = searchParams.get("u")?.trim();
  if (!raw) {
    return NextResponse.json(
      { error: "Missing ?u=username", code: "invalid_schema" },
      { status: 400 }
    );
  }
  const username = UsernameInput.parse(raw);
  const results = await enumerateUsername(username);
  const payload = {
    query: username,
    runAt: new Date().toISOString(),
    total: results.length,
    found: results.filter((r) => r.status === "found").length,
    notFound: results.filter((r) => r.status === "not_found").length,
    unavailable: results.filter((r) => r.status === "unavailable").length,
    results,
  };
  await saveSearch({
    module: "username",
    query: username,
    results: { total: payload.total, found: payload.found },
  });
  return NextResponse.json(payload);
});
