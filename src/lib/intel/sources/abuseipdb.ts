// AbuseIPDB v2 — requires ABUSEIPDB_API_KEY (free tier: 1000 req/day).

import { fetchJSON } from "@/lib/intel/retry";

export interface AbuseReport {
  ip: string;
  abuseConfidenceScore: number | null;
  countryCode: string | null;
  totalReports: number | null;
  lastReportedAt: string | null;
  isWhitelisted: boolean | null;
  usageType: string | null;
  isp: string | null;
  source: string;
  configured: boolean;
  warning?: string;
}

export async function abuseIpdbCheck(ip: string): Promise<AbuseReport> {
  const key = process.env.ABUSEIPDB_API_KEY;
  if (!key) {
    return base(ip, false, "ABUSEIPDB_API_KEY not set (free tier available)");
  }
  try {
    const data = await fetchJSON<any>(
      `https://api.abuseipdb.com/api/v2/check?ipAddress=${encodeURIComponent(ip)}&maxAgeInDays=90`,
      { headers: { Key: key }, timeoutMs: 12_000 }
    );
    const d = data?.data || {};
    return {
      ip,
      abuseConfidenceScore: d.abuseConfidenceScore ?? null,
      countryCode: d.countryCode ?? null,
      totalReports: d.totalReports ?? null,
      lastReportedAt: d.lastReportedAt ?? null,
      isWhitelisted: d.isWhitelisted ?? null,
      usageType: d.usageType ?? null,
      isp: d.isp ?? null,
      source: "AbuseIPDB v2",
      configured: true,
    };
  } catch (e: any) {
    return base(ip, true, e?.message || "fetch failed");
  }
}

function base(ip: string, configured: boolean, warning?: string): AbuseReport {
  return {
    ip, abuseConfidenceScore: null, countryCode: null, totalReports: null,
    lastReportedAt: null, isWhitelisted: null, usageType: null, isp: null,
    source: "AbuseIPDB v2", configured, warning,
  };
}
