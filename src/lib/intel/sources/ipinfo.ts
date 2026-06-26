// IPinfo.io — free tier with token (50k req/month).

import { cachedFetch } from "@/lib/intel/cached-fetch";
import { fetchJSON } from "@/lib/intel/retry";

export interface IpInfoReport {
  ip: string;
  city: string | null;
  region: string | null;
  country: string | null;
  loc: string | null;             // "lat,lng"
  org: string | null;
  postal: string | null;
  timezone: string | null;
  source: string;
  configured: boolean;
  warning?: string;
}

export async function ipinfoLookup(ip: string): Promise<IpInfoReport> {
  const token = process.env.IPINFO_TOKEN;
  if (!token) {
    return base(ip, false, "IPINFO_TOKEN not set (free 50k/month tier)");
  }
  try {
    const data = await cachedFetch(`ipinfo:${ip}`, () =>
      fetchJSON<any>(`https://ipinfo.io/${encodeURIComponent(ip)}?token=${encodeURIComponent(token)}`, {
        timeoutMs: 8_000,
      }),
      { ttlMs: 300_000 }
    );
    return {
      ip,
      city: data.city ?? null,
      region: data.region ?? null,
      country: data.country ?? null,
      loc: data.loc ?? null,
      org: data.org ?? null,
      postal: data.postal ?? null,
      timezone: data.timezone ?? null,
      source: "IPinfo.io",
      configured: true,
    };
  } catch (e: any) {
    return base(ip, true, e?.message || "fetch failed");
  }
}

function base(ip: string, configured: boolean, warning?: string): IpInfoReport {
  return {
    ip, city: null, region: null, country: null, loc: null,
    org: null, postal: null, timezone: null,
    source: "IPinfo.io", configured, warning,
  };
}
