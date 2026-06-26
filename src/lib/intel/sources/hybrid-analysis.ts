// Hybrid Analysis — requires HYBRID_ANALYSIS_API_KEY.

import { cachedFetch } from "@/lib/intel/cached-fetch";

export interface HybridAnalysisReport {
  hash: string;
  family: string | null;
  threatScore: number | null;
  verdict: string | null;
  environmentDescription: string | null;
  submissions: { submission_id: string; sha256: string; type: string }[];
  source: string;
  configured: boolean;
  warning?: string;
}

export async function hybridAnalysisHash(hash: string): Promise<HybridAnalysisReport> {
  const key = process.env.HYBRID_ANALYSIS_API_KEY;
  if (!key) return base(hash, false, "HYBRID_ANALYSIS_API_KEY not set");
  try {
    const data = await cachedFetch(`hybrid:${hash}`, async () => {
      const body = new URLSearchParams({ hash }).toString();
      const res = await fetch("https://www.hybrid-analysis.com/api/v2/search/hash", {
        method: "POST",
        headers: {
          "api-key": key,
          "user-agent": "Falcon Sandbox",
          accept: "application/json",
          "content-type": "application/x-www-form-urlencoded",
        },
        body,
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
      return res.json();
    }, { ttlMs: 60 * 60 * 1000 });

    const first = Array.isArray(data) && data[0] ? data[0] : null;
    if (!first) {
      return { ...base(hash, true), source: "Hybrid Analysis" };
    }
    return {
      hash,
      family: first.vx_family ?? null,
      threatScore: typeof first.threat_score === "number" ? first.threat_score : null,
      verdict: first.verdict ?? null,
      environmentDescription: first.environment_description ?? null,
      submissions: (data as any[]).slice(0, 5).map((d) => ({
        submission_id: d.job_id || d.submission_id || "",
        sha256: d.sha256 || hash,
        type: d.type || "",
      })),
      source: "Hybrid Analysis",
      configured: true,
    };
  } catch (e: any) {
    return base(hash, true, e?.message || "fetch failed");
  }
}

function base(hash: string, configured: boolean, warning?: string): HybridAnalysisReport {
  return {
    hash, family: null, threatScore: null, verdict: null, environmentDescription: null,
    submissions: [],
    source: "Hybrid Analysis", configured, warning,
  };
}
