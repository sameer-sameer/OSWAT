// Real free threat intelligence feeds. URLhaus + MalwareBazaar are keyless.
// OTX, CIRCL and AbuseIPDB are optional (env-gated).

import { mbRecent } from "@/lib/intel/sources/malwarebazaar";

export interface ThreatRecord {
  id: string;
  type: string;
  indicator: string;
  threat: string | null;
  tags: string[];
  reporter: string | null;
  date: string;
  source: string;
  url: string | null;
}

export interface ThreatBundle {
  records: ThreatRecord[];
  source: string;
  fetchedAt: string;
  error?: string;
}

export async function fetchUrlhausRecent(): Promise<ThreatBundle> {
  try {
    const res = await fetch("https://urlhaus.abuse.ch/downloads/json_recent/", {
      headers: { "User-Agent": "OSWAT-OSINT/1.0" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Record<string, any[]>;
    const records: ThreatRecord[] = [];
    Object.values(data).forEach((bucket) => {
      bucket.forEach((entry: any) => {
        records.push({
          id: String(entry.id),
          type: "URL",
          indicator: entry.url,
          threat: entry.threat || null,
          tags: entry.tags ? entry.tags : [],
          reporter: entry.reporter || null,
          date: entry.dateadded || new Date().toISOString(),
          source: "URLhaus (abuse.ch)",
          url: entry.urlhaus_reference || null,
        });
      });
    });
    return {
      records: records.slice(0, 100),
      source: "URLhaus (abuse.ch)",
      fetchedAt: new Date().toISOString(),
    };
  } catch (e: any) {
    return {
      records: [],
      source: "URLhaus (abuse.ch)",
      fetchedAt: new Date().toISOString(),
      error: e?.message || "Feed unavailable",
    };
  }
}

export async function fetchOtxPulses(): Promise<ThreatBundle> {
  const key = process.env.OTX_API_KEY;
  if (!key) {
    return {
      records: [],
      source: "AlienVault OTX",
      fetchedAt: new Date().toISOString(),
      error: "OTX_API_KEY not configured (free, optional)",
    };
  }
  try {
    const res = await fetch(
      "https://otx.alienvault.com/api/v1/pulses/subscribed?limit=20",
      {
        headers: { "X-OTX-API-KEY": key, "User-Agent": "OSWAT-OSINT/1.0" },
        signal: AbortSignal.timeout(15_000),
      }
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { results: any[] };
    const records: ThreatRecord[] = data.results.flatMap((p) =>
      (p.indicators || []).slice(0, 5).map((i: any) => ({
        id: i.id || `${p.id}-${i.indicator}`,
        type: i.type,
        indicator: i.indicator,
        threat: p.name,
        tags: p.tags || [],
        reporter: p.author_name || null,
        date: p.created || new Date().toISOString(),
        source: "AlienVault OTX",
        url: `https://otx.alienvault.com/pulse/${p.id}`,
      }))
    );
    return { records, source: "AlienVault OTX", fetchedAt: new Date().toISOString() };
  } catch (e: any) {
    return {
      records: [],
      source: "AlienVault OTX",
      fetchedAt: new Date().toISOString(),
      error: e?.message || "Feed unavailable",
    };
  }
}

export async function fetchMalwareBazaarRecent(): Promise<ThreatBundle> {
  const r = await mbRecent(60);
  return {
    records: r.records.map((s) => ({
      id: s.sha256,
      type: "FILE_HASH",
      indicator: s.sha256,
      threat: s.family || s.signature || null,
      tags: s.tags,
      reporter: null,
      date: s.firstSeen || new Date().toISOString(),
      source: s.source,
      url: s.reference,
    })),
    source: "MalwareBazaar (abuse.ch)",
    fetchedAt: new Date().toISOString(),
    error: r.warning,
  };
}
