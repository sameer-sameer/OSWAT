// SecurityTrails — requires SECURITYTRAILS_API_KEY (free tier available).

import { fetchJSON } from "@/lib/intel/retry";

export interface StDomainReport {
  domain: string;
  subdomains: string[];
  history: { type: string; values: any[] }[];
  source: string;
  configured: boolean;
  warning?: string;
}

async function stFetch<T>(path: string): Promise<T> {
  const key = process.env.SECURITYTRAILS_API_KEY;
  if (!key) throw Object.assign(new Error("SECURITYTRAILS_API_KEY not set"), { configured: false });
  return fetchJSON<T>(`https://api.securitytrails.com/v1${path}`, {
    headers: { APIKEY: key },
    timeoutMs: 15_000,
  });
}

export async function stDomain(domain: string): Promise<StDomainReport> {
  try {
    const [subs, histA] = await Promise.all([
      stFetch<any>(`/domain/${encodeURIComponent(domain)}/subdomains?children_only=false`).catch(() => null),
      stFetch<any>(`/history/${encodeURIComponent(domain)}/dns/a`).catch(() => null),
    ]);
    const subdomains: string[] = (subs?.subdomains || [])
      .map((s: string) => `${s}.${domain}`)
      .slice(0, 500);
    const history = [{ type: "A", values: histA?.records || [] }];
    return {
      domain,
      subdomains,
      history,
      source: "SecurityTrails v1",
      configured: true,
    };
  } catch (e: any) {
    return {
      domain,
      subdomains: [],
      history: [],
      source: "SecurityTrails v1",
      configured: e?.configured !== false,
      warning: e?.message || "fetch failed",
    };
  }
}
