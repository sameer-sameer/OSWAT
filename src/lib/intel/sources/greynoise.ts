// GreyNoise Community API — free community tier, key-gated.
// Returns whether an IP is a benign known scanner or malicious mass-scanner.

import { cachedFetch } from "@/lib/intel/cached-fetch";
import { fetchJSON } from "@/lib/intel/retry";

export interface GreyNoiseReport {
  ip: string;
  noise: boolean | null;        // is the IP a known internet scanner
  riot: boolean | null;          // is the IP in GreyNoise RIOT (benign infra)
  classification: string | null; // malicious / benign / unknown
  name: string | null;           // actor name e.g. "Censys"
  link: string | null;
  lastSeen: string | null;
  source: string;
  configured: boolean;
  warning?: string;
}

export async function greynoiseCommunity(ip: string): Promise<GreyNoiseReport> {
  const key = process.env.GREYNOISE_API_KEY;
  if (!key) {
    return base(ip, false, "GREYNOISE_API_KEY not set (free community tier)");
  }
  try {
    const data = await cachedFetch(`greynoise:${ip}`, () =>
      fetchJSON<any>(`https://api.greynoise.io/v3/community/${encodeURIComponent(ip)}`, {
        headers: { key, Accept: "application/json" },
        timeoutMs: 10_000,
      }),
      { ttlMs: 300_000 }
    );
    return {
      ip,
      noise: data.noise ?? null,
      riot: data.riot ?? null,
      classification: data.classification ?? null,
      name: data.name ?? null,
      link: data.link ?? null,
      lastSeen: data.last_seen ?? null,
      source: "GreyNoise Community v3",
      configured: true,
    };
  } catch (e: any) {
    return base(ip, true, e?.message || "fetch failed");
  }
}

function base(ip: string, configured: boolean, warning?: string): GreyNoiseReport {
  return {
    ip, noise: null, riot: null, classification: null, name: null, link: null, lastSeen: null,
    source: "GreyNoise Community v3", configured, warning,
  };
}
