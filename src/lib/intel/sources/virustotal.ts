// VirusTotal v3 — requires VIRUSTOTAL_API_KEY (free public tier available).

import { fetchJSON } from "@/lib/intel/retry";

interface VtAnalysisStats {
  harmless: number; malicious: number; suspicious: number;
  undetected: number; timeout: number;
}

export interface VtResource {
  type: "domain" | "ip" | "file" | "url";
  id: string;
  reputation: number | null;
  totalVotes: { harmless: number; malicious: number } | null;
  lastAnalysisStats: VtAnalysisStats | null;
  categories: Record<string, string> | null;
  source: string;
  configured: boolean;
  warning?: string;
}

async function vtFetch(path: string) {
  const key = process.env.VIRUSTOTAL_API_KEY;
  if (!key) throw Object.assign(new Error("VIRUSTOTAL_API_KEY not set"), { configured: false });
  return fetchJSON<any>(`https://www.virustotal.com/api/v3${path}`, {
    headers: { "x-apikey": key },
    timeoutMs: 15_000,
  });
}

export async function vtDomain(domain: string): Promise<VtResource> {
  try {
    const r = await vtFetch(`/domains/${encodeURIComponent(domain)}`);
    const a = r?.data?.attributes || {};
    return {
      type: "domain", id: domain,
      reputation: typeof a.reputation === "number" ? a.reputation : null,
      totalVotes: a.total_votes || null,
      lastAnalysisStats: a.last_analysis_stats || null,
      categories: a.categories || null,
      source: "VirusTotal v3",
      configured: true,
    };
  } catch (e: any) {
    return baseUnavailable("domain", domain, e);
  }
}

export async function vtIp(ip: string): Promise<VtResource> {
  try {
    const r = await vtFetch(`/ip_addresses/${encodeURIComponent(ip)}`);
    const a = r?.data?.attributes || {};
    return {
      type: "ip", id: ip,
      reputation: typeof a.reputation === "number" ? a.reputation : null,
      totalVotes: a.total_votes || null,
      lastAnalysisStats: a.last_analysis_stats || null,
      categories: null,
      source: "VirusTotal v3",
      configured: true,
    };
  } catch (e: any) {
    return baseUnavailable("ip", ip, e);
  }
}

export async function vtFileHash(hash: string): Promise<VtResource> {
  try {
    const r = await vtFetch(`/files/${encodeURIComponent(hash)}`);
    const a = r?.data?.attributes || {};
    return {
      type: "file", id: hash,
      reputation: typeof a.reputation === "number" ? a.reputation : null,
      totalVotes: a.total_votes || null,
      lastAnalysisStats: a.last_analysis_stats || null,
      categories: a.popular_threat_classification || null,
      source: "VirusTotal v3",
      configured: true,
    };
  } catch (e: any) {
    return baseUnavailable("file", hash, e);
  }
}

function baseUnavailable(type: VtResource["type"], id: string, e: any): VtResource {
  const configured = e?.configured !== false;
  return {
    type, id,
    reputation: null, totalVotes: null, lastAnalysisStats: null, categories: null,
    source: "VirusTotal v3",
    configured,
    warning: e?.message || "fetch failed",
  };
}
