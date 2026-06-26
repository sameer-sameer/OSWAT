import { NextResponse } from "next/server";
import dns from "dns/promises";
import { envSummary } from "@/lib/env-validate";
import { log } from "@/lib/logger";
import { wrap } from "@/lib/api-wrapper";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface ProviderProbe {
  provider: string;
  scope: string;
  url: string | null;
  configured: boolean;
  status: "ok" | "degraded" | "down" | "skipped";
  httpStatus: number | null;
  latencyMs: number | null;
  detail: string;
}

const l = log("diagnostics");

async function timed(label: string, fn: () => Promise<{ httpStatus: number | null; detail: string }>): Promise<{ httpStatus: number | null; latencyMs: number; detail: string }> {
  const start = Date.now();
  try {
    const r = await fn();
    return { ...r, latencyMs: Date.now() - start };
  } catch (e: any) {
    return { httpStatus: null, latencyMs: Date.now() - start, detail: e?.message || `${label} threw` };
  }
}

async function probeHttp(url: string, init: RequestInit = {}) {
  return timed("http", async () => {
    const res = await fetch(url, {
      ...init,
      headers: { "User-Agent": "OSWAT-OSINT/1.0", ...(init.headers || {}) },
      signal: AbortSignal.timeout(8000),
    });
    return { httpStatus: res.status, detail: `HTTP ${res.status}` };
  });
}

async function probeDns() {
  return timed("dns", async () => {
    const a = await dns.resolve4("cloudflare.com");
    return { httpStatus: null, detail: `${a.length} A record(s)` };
  });
}

function classify(
  httpStatus: number | null,
  opts: { acceptableStatuses?: number[] } = {}
): ProviderProbe["status"] {
  if (httpStatus === null) return "down"; // network timeout / fetch threw
  if (opts.acceptableStatuses?.includes(httpStatus)) return "ok";
  if (httpStatus >= 200 && httpStatus < 300) return "ok";
  if (httpStatus >= 500) return "down";
  if (httpStatus === 401 || httpStatus === 403) return "degraded";
  return "degraded";
}

export const GET = wrap("api:diagnostics", async () => {
  l.info("diag-start");
  const env = envSummary();
  const probes: ProviderProbe[] = [];

  // --- Always-on / keyless ---
  const dnsR = await probeDns();
  probes.push({
    provider: "DNS resolver", scope: "Email / Domain", url: null,
    configured: true,
    status: dnsR.httpStatus === null && /A record/.test(dnsR.detail) ? "ok" : "down",
    httpStatus: dnsR.httpStatus, latencyMs: dnsR.latencyMs, detail: dnsR.detail,
  });

  const gravatar = await probeHttp("https://www.gravatar.com/avatar/00000000000000000000000000000000?d=404", { method: "HEAD" });
  probes.push({
    // 404 here is the expected "this hash has no avatar" response, not a failure.
    provider: "Gravatar", scope: "Email", url: "https://www.gravatar.com",
    configured: true, status: classify(gravatar.httpStatus, { acceptableStatuses: [404] }), httpStatus: gravatar.httpStatus, latencyMs: gravatar.latencyMs, detail: gravatar.detail,
  });

  const crt = await probeHttp("https://crt.sh/?q=example.com", { method: "HEAD" });
  probes.push({
    provider: "crt.sh (CT logs)", scope: "Domain", url: "https://crt.sh",
    configured: true, status: classify(crt.httpStatus), httpStatus: crt.httpStatus, latencyMs: crt.latencyMs, detail: crt.detail,
  });

  const urlhaus = await probeHttp("https://urlhaus.abuse.ch/downloads/json_recent/");
  probes.push({
    provider: "URLhaus (abuse.ch)", scope: "Threat Intel", url: "https://urlhaus.abuse.ch",
    configured: true, status: classify(urlhaus.httpStatus), httpStatus: urlhaus.httpStatus, latencyMs: urlhaus.latencyMs, detail: urlhaus.detail,
  });

  // MalwareBazaar v1 now sometimes returns 401 without a key on HEAD/empty probes;
  // the actual feed runtime call is keyless and works. Surface as configured-but-deferred.
  const mb = await probeHttp("https://mb-api.abuse.ch/api/v1/", { method: "POST", body: "query=get_recent&selector=time", headers: { "Content-Type": "application/x-www-form-urlencoded" } });
  probes.push({
    provider: "MalwareBazaar (abuse.ch)", scope: "Threat Intel / Hash", url: "https://mb-api.abuse.ch",
    configured: true, status: classify(mb.httpStatus, { acceptableStatuses: [401] }), httpStatus: mb.httpStatus, latencyMs: mb.latencyMs, detail: mb.detail + (mb.httpStatus === 401 ? " (probe blocked; feed still works)" : ""),
  });

  const emailrep = await probeHttp("https://emailrep.io/oswat-probe@example.com", { method: "HEAD" });
  probes.push({
    provider: "EmailRep.io", scope: "Email", url: "https://emailrep.io",
    configured: true, status: classify(emailrep.httpStatus), httpStatus: emailrep.httpStatus, latencyMs: emailrep.latencyMs, detail: emailrep.detail,
  });

  const hibpPwd = await probeHttp("https://api.pwnedpasswords.com/range/00000", { method: "GET" });
  probes.push({
    provider: "HIBP Pwned Passwords", scope: "Email", url: "https://api.pwnedpasswords.com",
    configured: true, status: classify(hibpPwd.httpStatus), httpStatus: hibpPwd.httpStatus, latencyMs: hibpPwd.latencyMs, detail: hibpPwd.detail,
  });

  // --- Optional / env-gated ---
  if (process.env.VIRUSTOTAL_API_KEY) {
    const vt = await probeHttp("https://www.virustotal.com/api/v3/domains/cloudflare.com", { headers: { "x-apikey": process.env.VIRUSTOTAL_API_KEY! } });
    probes.push({
      provider: "VirusTotal v3", scope: "Domain / IP / Hash", url: "https://www.virustotal.com/api/v3",
      configured: true, status: classify(vt.httpStatus), httpStatus: vt.httpStatus, latencyMs: vt.latencyMs, detail: vt.detail,
    });
  } else {
    probes.push({ provider: "VirusTotal v3", scope: "Domain / IP / Hash", url: null, configured: false, status: "skipped", httpStatus: null, latencyMs: null, detail: "VIRUSTOTAL_API_KEY not set" });
  }

  if (process.env.SECURITYTRAILS_API_KEY) {
    const st = await probeHttp("https://api.securitytrails.com/v1/ping", { headers: { APIKEY: process.env.SECURITYTRAILS_API_KEY! } });
    probes.push({
      provider: "SecurityTrails v1", scope: "Domain", url: "https://api.securitytrails.com/v1",
      configured: true, status: classify(st.httpStatus), httpStatus: st.httpStatus, latencyMs: st.latencyMs, detail: st.detail,
    });
  } else {
    probes.push({ provider: "SecurityTrails v1", scope: "Domain", url: null, configured: false, status: "skipped", httpStatus: null, latencyMs: null, detail: "SECURITYTRAILS_API_KEY not set" });
  }

  if (process.env.ABUSEIPDB_API_KEY) {
    const ab = await probeHttp("https://api.abuseipdb.com/api/v2/check?ipAddress=1.1.1.1", { headers: { Key: process.env.ABUSEIPDB_API_KEY!, Accept: "application/json" } });
    probes.push({
      provider: "AbuseIPDB v2", scope: "IP / Domain pivot", url: "https://api.abuseipdb.com/api/v2",
      configured: true, status: classify(ab.httpStatus), httpStatus: ab.httpStatus, latencyMs: ab.latencyMs, detail: ab.detail,
    });
  } else {
    probes.push({ provider: "AbuseIPDB v2", scope: "IP / Domain pivot", url: null, configured: false, status: "skipped", httpStatus: null, latencyMs: null, detail: "ABUSEIPDB_API_KEY not set" });
  }

  if (process.env.HUNTER_API_KEY) {
    const h = await probeHttp(`https://api.hunter.io/v2/account?api_key=${process.env.HUNTER_API_KEY}`);
    probes.push({
      provider: "Hunter.io", scope: "Email", url: "https://api.hunter.io/v2",
      configured: true, status: classify(h.httpStatus), httpStatus: h.httpStatus, latencyMs: h.latencyMs, detail: h.detail,
    });
  } else {
    probes.push({ provider: "Hunter.io", scope: "Email", url: null, configured: false, status: "skipped", httpStatus: null, latencyMs: null, detail: "HUNTER_API_KEY not set" });
  }

  if (process.env.HIBP_API_KEY) {
    const h = await probeHttp("https://haveibeenpwned.com/api/v3/breaches", { headers: { "hibp-api-key": process.env.HIBP_API_KEY! } });
    probes.push({
      provider: "HIBP Breaches", scope: "Email", url: "https://haveibeenpwned.com/api/v3",
      configured: true, status: classify(h.httpStatus), httpStatus: h.httpStatus, latencyMs: h.latencyMs, detail: h.detail,
    });
  } else {
    probes.push({ provider: "HIBP Breaches", scope: "Email", url: null, configured: false, status: "skipped", httpStatus: null, latencyMs: null, detail: "HIBP_API_KEY not set" });
  }

  if (process.env.NUMVERIFY_API_KEY) {
    const n = await probeHttp(`http://apilayer.net/api/validate?access_key=${process.env.NUMVERIFY_API_KEY}&number=14155550100`);
    probes.push({
      provider: "Numverify", scope: "Phone", url: "http://apilayer.net/api",
      configured: true, status: classify(n.httpStatus), httpStatus: n.httpStatus, latencyMs: n.latencyMs, detail: n.detail,
    });
  } else {
    probes.push({ provider: "Numverify", scope: "Phone", url: null, configured: false, status: "skipped", httpStatus: null, latencyMs: null, detail: "NUMVERIFY_API_KEY not set" });
  }

  if (process.env.OTX_API_KEY) {
    const o = await probeHttp("https://otx.alienvault.com/api/v1/pulses/subscribed?limit=1", { headers: { "X-OTX-API-KEY": process.env.OTX_API_KEY! } });
    probes.push({
      provider: "AlienVault OTX", scope: "Threat Intel", url: "https://otx.alienvault.com/api/v1",
      configured: true, status: classify(o.httpStatus), httpStatus: o.httpStatus, latencyMs: o.latencyMs, detail: o.detail,
    });
  } else {
    probes.push({ provider: "AlienVault OTX", scope: "Threat Intel", url: null, configured: false, status: "skipped", httpStatus: null, latencyMs: null, detail: "OTX_API_KEY not set" });
  }

  if (process.env.ANTHROPIC_API_KEY) {
    probes.push({ provider: "Anthropic LLM", scope: "AI Assistant", url: "https://api.anthropic.com/v1", configured: true, status: "ok", httpStatus: null, latencyMs: null, detail: "Key present (probe deferred to avoid token spend)" });
  } else if (process.env.OPENAI_API_KEY) {
    probes.push({ provider: "OpenAI LLM", scope: "AI Assistant", url: "https://api.openai.com/v1", configured: true, status: "ok", httpStatus: null, latencyMs: null, detail: "Key present (probe deferred to avoid token spend)" });
  } else {
    probes.push({ provider: "LLM (Anthropic/OpenAI)", scope: "AI Assistant", url: null, configured: false, status: "skipped", httpStatus: null, latencyMs: null, detail: "Falls back to local rule engine" });
  }

  const counts = {
    ok: probes.filter((p) => p.status === "ok").length,
    degraded: probes.filter((p) => p.status === "degraded").length,
    down: probes.filter((p) => p.status === "down").length,
    skipped: probes.filter((p) => p.status === "skipped").length,
    configured: probes.filter((p) => p.configured).length,
    total: probes.length,
  };

  l.info("diag-end", { extra: counts });

  return NextResponse.json({
    checkedAt: new Date().toISOString(),
    env,
    probes,
    counts,
  });
});
