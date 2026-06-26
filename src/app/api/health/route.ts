import { NextResponse } from "next/server";
import dns from "dns/promises";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface CheckResult {
  source: string;
  status: "ok" | "degraded" | "down";
  latencyMs: number | null;
  detail?: string;
}

async function timed<T>(fn: () => Promise<T>): Promise<{ result?: T; error?: string; ms: number }> {
  const start = Date.now();
  try {
    const result = await fn();
    return { result, ms: Date.now() - start };
  } catch (e: any) {
    return { error: e?.message || "error", ms: Date.now() - start };
  }
}

async function checkUrl(url: string, opts: { method?: string } = {}): Promise<CheckResult> {
  const t = await timed(async () =>
    fetch(url, {
      method: opts.method || "HEAD",
      signal: AbortSignal.timeout(8000),
      headers: { "User-Agent": "OSWAT-OSINT/1.0" },
    })
  );
  if (t.error || !t.result) {
    return { source: url, status: "down", latencyMs: t.ms, detail: t.error || "request failed" };
  }
  const res = t.result;
  return {
    source: url,
    status: res.ok ? "ok" : res.status < 500 ? "degraded" : "down",
    latencyMs: t.ms,
    detail: `HTTP ${res.status}`,
  };
}

async function checkDns(): Promise<CheckResult> {
  const t = await timed(() => dns.resolve4("cloudflare.com"));
  if (t.error) return { source: "DNS resolver", status: "down", latencyMs: t.ms, detail: t.error };
  return { source: "DNS resolver", status: "ok", latencyMs: t.ms, detail: `${t.result?.length || 0} answer(s)` };
}

export async function GET() {
  const checks = await Promise.all([
    checkDns(),
    checkUrl("https://www.gravatar.com/avatar/00000000000000000000000000000000?d=404"),
    checkUrl("https://crt.sh/?q=example.com", { method: "HEAD" }),
    checkUrl("https://urlhaus.abuse.ch/downloads/json_recent/"),
    checkUrl("https://api.github.com/zen", { method: "GET" }),
  ]);

  const labelMap: Record<string, string> = {
    "DNS resolver": "DNS resolver (system)",
    "https://www.gravatar.com/avatar/00000000000000000000000000000000?d=404": "Gravatar",
    "https://crt.sh/?q=example.com": "crt.sh (certificate transparency)",
    "https://urlhaus.abuse.ch/downloads/json_recent/": "URLhaus (abuse.ch)",
    "https://api.github.com/zen": "GitHub API",
  };
  const renamed = checks.map((c) => ({ ...c, source: labelMap[c.source] || c.source }));

  const otxConfigured = !!process.env.OTX_API_KEY;
  const abuseipdbConfigured = !!process.env.ABUSEIPDB_API_KEY;

  return NextResponse.json({
    checkedAt: new Date().toISOString(),
    checks: renamed,
    integrations: {
      OTX: otxConfigured ? "configured" : "optional (set OTX_API_KEY)",
      AbuseIPDB: abuseipdbConfigured ? "configured" : "optional (set ABUSEIPDB_API_KEY)",
    },
  });
}
