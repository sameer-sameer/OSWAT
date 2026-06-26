import { NextResponse } from "next/server";
import { wrap } from "@/lib/api-wrapper";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { IpInput } from "@/lib/validators";
import { saveSearch } from "@/lib/intel/save-search";
import { abuseIpdbCheck, type AbuseReport } from "@/lib/intel/sources/abuseipdb";
import { vtIp, type VtResource } from "@/lib/intel/sources/virustotal";
import { greynoiseCommunity, type GreyNoiseReport } from "@/lib/intel/sources/greynoise";
import { shodanHost, type ShodanReport } from "@/lib/intel/sources/shodan";
import { ipinfoLookup, type IpInfoReport } from "@/lib/intel/sources/ipinfo";
import { cachedFetch } from "@/lib/intel/cached-fetch";
import { fetchJSON } from "@/lib/intel/retry";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function reverseDns(ip: string): Promise<string[] | null> {
  try {
    const dns = await import("dns/promises");
    return await dns.reverse(ip);
  } catch { return null; }
}

async function ipApiGeo(ip: string) {
  try {
    return await cachedFetch(`ipapi:${ip}`, () =>
      fetchJSON<any>(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=66842623`, { timeoutMs: 8000 }),
      { ttlMs: 300_000 }
    );
  } catch (e: any) {
    return { error: e?.message || "ip-api.com unavailable" };
  }
}

async function otxIp(ip: string) {
  const key = process.env.OTX_API_KEY;
  if (!key) return { configured: false, data: null, source: "AlienVault OTX", warning: "OTX_API_KEY not set" };
  try {
    const data = await cachedFetch(`otx:${ip}`, () =>
      fetchJSON<any>(`https://otx.alienvault.com/api/v1/indicators/IPv4/${encodeURIComponent(ip)}/general`,
        { headers: { "X-OTX-API-KEY": key }, timeoutMs: 12_000 }),
      { ttlMs: 60 * 60 * 1000 }
    );
    return { configured: true, data, source: "AlienVault OTX" };
  } catch (e: any) {
    return { configured: true, data: null, source: "AlienVault OTX", warning: e?.message || "fetch failed" };
  }
}

export interface IpReport {
  ip: string;
  reverseDns: string[] | null;
  geo: any;
  abuseipdb: AbuseReport;
  virustotal: VtResource;
  greynoise: GreyNoiseReport;
  shodan: ShodanReport;
  ipinfo: IpInfoReport;
  otx: any;
  sources: string[];
  fetchedAt: string;
}

export const GET = wrap("api:intel:ip", async (req) => {
  rateLimit(`intel:ip:${clientIp(req)}`, limits.intel);
  const { searchParams } = new URL(req.url);
  const raw = searchParams.get("ip")?.trim();
  if (!raw) {
    return NextResponse.json(
      { error: "Provide ?ip=<IPv4 or IPv6>", code: "invalid_schema" },
      { status: 400 }
    );
  }
  const ip = IpInput.parse(raw);
  const [ptr, geo, abuse, vt, gn, shodan, ipinfo, otx] = await Promise.all([
    reverseDns(ip),
    ipApiGeo(ip),
    abuseIpdbCheck(ip).catch(() => null),
    vtIp(ip).catch(() => null),
    greynoiseCommunity(ip).catch(() => null),
    shodanHost(ip).catch(() => null),
    ipinfoLookup(ip).catch(() => null),
    otxIp(ip),
  ]);

  const sources = ["Reverse DNS", "ip-api.com"];
  if (abuse?.configured && !abuse.warning) sources.push(abuse.source);
  if (vt?.configured && !vt.warning) sources.push(vt.source);
  if (gn?.configured && !gn.warning) sources.push(gn.source);
  if (shodan?.configured && !shodan.warning) sources.push(shodan.source);
  if (ipinfo?.configured && !ipinfo.warning) sources.push(ipinfo.source);
  if (otx?.configured && !otx.warning) sources.push(otx.source);

  await saveSearch({
    module: "ip",
    query: ip,
    results: {
      country: (geo as any)?.country,
      abuseConfidence: (abuse as any)?.abuseConfidenceScore,
      shodanPorts: (shodan as any)?.data?.ports?.length ?? 0,
    },
  });

  return NextResponse.json({
    ip,
    reverseDns: ptr,
    geo,
    abuseipdb: abuse,
    virustotal: vt,
    greynoise: gn,
    shodan,
    ipinfo,
    otx,
    sources,
    fetchedAt: new Date().toISOString(),
  });
});
