// Shodan v1 — requires SHODAN_API_KEY (free tier: 100 queries/month).

import { cachedFetch } from "@/lib/intel/cached-fetch";
import { fetchJSON } from "@/lib/intel/retry";

export interface ShodanReport {
  ip: string;
  org: string | null;
  isp: string | null;
  asn: string | null;
  country: string | null;
  city: string | null;
  ports: number[];
  hostnames: string[];
  tags: string[];
  vulns: string[];
  lastUpdate: string | null;
  source: string;
  configured: boolean;
  warning?: string;
}

export async function shodanHost(ip: string): Promise<ShodanReport> {
  const key = process.env.SHODAN_API_KEY;
  if (!key) {
    return base(ip, false, "SHODAN_API_KEY not set (free tier available)");
  }
  try {
    const data = await cachedFetch(`shodan:${ip}`, () =>
      fetchJSON<any>(`https://api.shodan.io/shodan/host/${encodeURIComponent(ip)}?key=${encodeURIComponent(key)}`, {
        timeoutMs: 15_000,
      }),
      { ttlMs: 300_000 }
    );
    return {
      ip,
      org: data.org ?? null,
      isp: data.isp ?? null,
      asn: data.asn ?? null,
      country: data.country_name ?? null,
      city: data.city ?? null,
      ports: Array.isArray(data.ports) ? data.ports : [],
      hostnames: Array.isArray(data.hostnames) ? data.hostnames : [],
      tags: Array.isArray(data.tags) ? data.tags : [],
      vulns: Array.isArray(data.vulns) ? data.vulns : [],
      lastUpdate: data.last_update ?? null,
      source: "Shodan v1",
      configured: true,
    };
  } catch (e: any) {
    return base(ip, true, e?.message || "fetch failed");
  }
}

function base(ip: string, configured: boolean, warning?: string): ShodanReport {
  return {
    ip, org: null, isp: null, asn: null, country: null, city: null,
    ports: [], hostnames: [], tags: [], vulns: [], lastUpdate: null,
    source: "Shodan v1", configured, warning,
  };
}
