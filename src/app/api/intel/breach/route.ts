import { NextResponse } from "next/server";
import { wrap } from "@/lib/api-wrapper";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { BreachInput } from "@/lib/validators";
import { saveSearch } from "@/lib/intel/save-search";
import { checkAccountBreaches } from "@/lib/intel/sources/hibp";
import { intelxSearch } from "@/lib/intel/sources/intelx";
import { dehashedSearch } from "@/lib/intel/sources/dehashed";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = wrap("api:intel:breach", async (req) => {
  rateLimit(`intel:breach:${clientIp(req)}`, limits.expensive);
  const body = BreachInput.parse(await req.json());

  // HIBP only accepts emails for breach-by-account; skip when input is a username.
  const hibpPromise =
    body.type === "email"
      ? checkAccountBreaches(body.value)
      : Promise.resolve({
          configured: false,
          breaches: [],
          source: "HaveIBeenPwned (breaches)",
          warning: "HIBP breach-by-account only supports email addresses",
        });
  const [hibp, intelx, dehashed] = await Promise.all([
    hibpPromise,
    intelxSearch(body.value),
    dehashedSearch(body.value),
  ]);

  const sources: string[] = [];
  if (hibp?.configured && !hibp.warning) sources.push(hibp.source);
  if (intelx?.configured && !intelx.warning) sources.push(intelx.source);
  if (dehashed?.configured && !dehashed.warning) sources.push(dehashed.source);

  const payload = {
    query: body.value,
    type: body.type,
    fetchedAt: new Date().toISOString(),
    sources,
    haveibeenpwned: hibp,
    intelx,
    dehashed,
    summary: {
      hibpBreaches: hibp?.breaches?.length ?? 0,
      intelxRecords: intelx?.records?.length ?? 0,
      dehashedEntries: dehashed?.entries?.length ?? 0,
    },
  };
  await saveSearch({
    module: "breach",
    query: `${body.type}:${body.value}`,
    results: payload.summary,
  });
  return NextResponse.json(payload);
});
