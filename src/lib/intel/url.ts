// URL OSINT. Free-tier: follow redirects, extract OpenGraph/title/favicon.
// Optional (env-gated): VirusTotal v3 URL analysis + urlscan.io submit.

import { fetchJSON } from "@/lib/intel/retry";

const USER_AGENT = "OSWAT-OSINT/1.0";

export interface UrlReport {
  input: string;
  finalUrl: string;
  redirectChain: { from: string; to: string; status: number }[];
  status: number | null;
  contentType: string | null;
  title: string | null;
  meta: Record<string, string>;
  favicon: string | null;
  virusTotal: {
    configured: boolean;
    data: any;
    source: string;
    warning?: string;
  };
  urlscan: {
    configured: boolean;
    data: any;
    source: string;
    warning?: string;
  };
  sources: string[];
  warnings: string[];
  fetchedAt: string;
}

const MAX_HOPS = 8;

async function fetchHop(url: string): Promise<Response> {
  return fetch(url, {
    method: "GET",
    redirect: "manual",
    headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml,*/*;q=0.8" },
    signal: AbortSignal.timeout(12_000),
  });
}

export async function unshorten(url: string): Promise<{
  finalUrl: string;
  status: number;
  contentType: string | null;
  redirects: { from: string; to: string; status: number }[];
  body: string | null;
}> {
  const redirects: { from: string; to: string; status: number }[] = [];
  let current = url;
  for (let i = 0; i < MAX_HOPS; i++) {
    const res = await fetchHop(current);
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) {
        return { finalUrl: current, status: res.status, contentType: res.headers.get("content-type"), redirects, body: null };
      }
      const next = new URL(loc, current).toString();
      redirects.push({ from: current, to: next, status: res.status });
      current = next;
      continue;
    }
    const ct = res.headers.get("content-type");
    const body = ct?.includes("text/html") ? await res.text() : null;
    return { finalUrl: current, status: res.status, contentType: ct, redirects, body };
  }
  return { finalUrl: current, status: 0, contentType: null, redirects, body: null };
}

function parseMeta(html: string): { title: string | null; meta: Record<string, string>; favicon: string | null } {
  const titleMatch = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  const title = titleMatch ? titleMatch[1].trim().slice(0, 500) : null;
  const meta: Record<string, string> = {};
  const re = /<meta\s+([^>]+)>/gi;
  for (const m of html.matchAll(re)) {
    const attrs = m[1];
    const name = attrs.match(/(?:name|property)=["']([^"']+)["']/i)?.[1];
    const content = attrs.match(/content=["']([^"']*)["']/i)?.[1];
    if (name && content !== undefined) meta[name.toLowerCase()] = content.slice(0, 1000);
  }
  const iconMatch = html.match(/<link[^>]+rel=["'](?:shortcut )?icon["'][^>]*href=["']([^"']+)["']/i);
  const favicon = iconMatch ? iconMatch[1] : null;
  return { title, meta, favicon };
}

async function virusTotalUrl(url: string): Promise<UrlReport["virusTotal"]> {
  const key = process.env.VIRUSTOTAL_API_KEY;
  if (!key) {
    return { configured: false, data: null, source: "VirusTotal v3", warning: "VIRUSTOTAL_API_KEY not set" };
  }
  try {
    const id = Buffer.from(url).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
    const data = await fetchJSON<any>(`https://www.virustotal.com/api/v3/urls/${id}`, {
      headers: { "x-apikey": key },
      timeoutMs: 12_000,
    });
    return { configured: true, data: data?.data || null, source: "VirusTotal v3" };
  } catch (e: any) {
    return { configured: true, data: null, source: "VirusTotal v3", warning: e?.message || "lookup failed" };
  }
}

async function urlscanSubmit(url: string): Promise<UrlReport["urlscan"]> {
  const key = process.env.URLSCAN_API_KEY;
  if (!key) {
    return { configured: false, data: null, source: "urlscan.io", warning: "URLSCAN_API_KEY not set" };
  }
  try {
    const res = await fetch("https://urlscan.io/api/v1/scan/", {
      method: "POST",
      headers: { "API-Key": key, "Content-Type": "application/json", "User-Agent": USER_AGENT },
      body: JSON.stringify({ url, visibility: "private" }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      return { configured: true, data: null, source: "urlscan.io", warning: `HTTP ${res.status}` };
    }
    const data = await res.json();
    return { configured: true, data, source: "urlscan.io" };
  } catch (e: any) {
    return { configured: true, data: null, source: "urlscan.io", warning: e?.message || "submit failed" };
  }
}

export async function analyzeUrl(url: string): Promise<UrlReport> {
  const warnings: string[] = [];
  const sources: string[] = [];

  let unshortened: Awaited<ReturnType<typeof unshorten>> | null = null;
  try {
    unshortened = await unshorten(url);
    sources.push("Redirect chain (HEAD/GET)");
  } catch (e: any) {
    warnings.push(`unshorten failed: ${e?.message || "fetch error"}`);
  }

  let title: string | null = null;
  let meta: Record<string, string> = {};
  let favicon: string | null = null;
  if (unshortened?.body) {
    const parsed = parseMeta(unshortened.body.slice(0, 200_000));
    title = parsed.title;
    meta = parsed.meta;
    favicon = parsed.favicon
      ? new URL(parsed.favicon, unshortened.finalUrl).toString()
      : new URL("/favicon.ico", unshortened.finalUrl).toString();
    sources.push("OpenGraph / meta tags");
  }

  const [virusTotal, urlscan] = await Promise.all([virusTotalUrl(url), urlscanSubmit(url)]);
  if (virusTotal.configured && !virusTotal.warning) sources.push(virusTotal.source);
  if (urlscan.configured && !urlscan.warning) sources.push(urlscan.source);

  return {
    input: url,
    finalUrl: unshortened?.finalUrl ?? url,
    redirectChain: unshortened?.redirects ?? [],
    status: unshortened?.status ?? null,
    contentType: unshortened?.contentType ?? null,
    title,
    meta,
    favicon,
    virusTotal,
    urlscan,
    sources,
    warnings,
    fetchedAt: new Date().toISOString(),
  };
}
