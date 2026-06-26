// WhoisXML API — requires WHOISXML_API_KEY (free tier).

import { cachedFetch } from "@/lib/intel/cached-fetch";
import { fetchJSON } from "@/lib/intel/retry";

export interface WhoisXmlReport {
  domain: string;
  registrar: string | null;
  registered: string | null;
  expires: string | null;
  updated: string | null;
  registrant: { name?: string | null; organization?: string | null; email?: string | null; country?: string | null };
  nameServers: string[];
  status: string[];
  source: string;
  configured: boolean;
  warning?: string;
}

export async function whoisxmlLookup(domain: string): Promise<WhoisXmlReport> {
  const key = process.env.WHOISXML_API_KEY;
  if (!key) return base(domain, false, "WHOISXML_API_KEY not set (free tier)");
  try {
    const data = await cachedFetch(`whoisxml:${domain}`, () =>
      fetchJSON<any>(
        `https://www.whoisxmlapi.com/whoisserver/WhoisService?apiKey=${encodeURIComponent(key)}&domainName=${encodeURIComponent(domain)}&outputFormat=JSON`,
        { timeoutMs: 15_000 }
      ),
      { ttlMs: 60 * 60 * 1000 }
    );
    const r = data?.WhoisRecord || {};
    return {
      domain,
      registrar: r.registrarName || null,
      registered: r.createdDate || null,
      expires: r.expiresDate || null,
      updated: r.updatedDate || null,
      registrant: {
        name: r.registrant?.name || null,
        organization: r.registrant?.organization || null,
        email: r.registrant?.email || null,
        country: r.registrant?.countryCode || null,
      },
      nameServers: r.nameServers?.hostNames || [],
      status: r.status?.split?.(",").map((s: string) => s.trim()).filter(Boolean) || [],
      source: "WhoisXML API",
      configured: true,
    };
  } catch (e: any) {
    return base(domain, true, e?.message || "fetch failed");
  }
}

function base(domain: string, configured: boolean, warning?: string): WhoisXmlReport {
  return {
    domain, registrar: null, registered: null, expires: null, updated: null,
    registrant: {}, nameServers: [], status: [],
    source: "WhoisXML API", configured, warning,
  };
}
