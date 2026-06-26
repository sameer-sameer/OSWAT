import dns from "dns/promises";
import tls from "tls";
import { vtDomain, type VtResource } from "@/lib/intel/sources/virustotal";
import { abuseIpdbCheck, type AbuseReport } from "@/lib/intel/sources/abuseipdb";
import { stDomain, type StDomainReport } from "@/lib/intel/sources/securitytrails";

export interface DnsRecord {
  type: string;
  value: string;
  ttl?: number;
}

export interface SslInfo {
  issuer: string | null;
  subject: string | null;
  validFrom: string | null;
  validTo: string | null;
  daysUntilExpiry: number | null;
  serial: string | null;
  fingerprint: string | null;
  protocol: string | null;
  source: string;
  error?: string;
}

export interface DomainReport {
  domain: string;
  whois: any | null;
  dns: DnsRecord[];
  ssl: SslInfo | null;
  subdomains: string[];
  securityHeaders: { name: string; value: string }[];
  technologies: string[];
  virustotal: VtResource | null;
  securitytrails: StDomainReport | null;
  ipReputations: AbuseReport[];
  sources: string[];
  warnings: string[];
}

async function safeResolve(type: string, host: string): Promise<DnsRecord[]> {
  try {
    let values: any;
    switch (type) {
      case "A": values = await dns.resolve4(host); break;
      case "AAAA": values = await dns.resolve6(host); break;
      case "MX":
        values = (await dns.resolveMx(host)).map(
          (r) => `${r.exchange} (priority ${r.priority})`
        );
        break;
      case "NS": values = await dns.resolveNs(host); break;
      case "TXT": values = (await dns.resolveTxt(host)).map((r) => r.join("")); break;
      case "CNAME":
        try { values = await dns.resolveCname(host); }
        catch { values = []; }
        break;
      default: return [];
    }
    return (values as string[]).map((v) => ({ type, value: v }));
  } catch {
    return [];
  }
}

async function fetchSSL(host: string): Promise<SslInfo> {
  return new Promise((resolve) => {
    const socket = tls.connect(
      { host, port: 443, servername: host, timeout: 8000 },
      () => {
        const cert = socket.getPeerCertificate(true);
        const protocol = socket.getProtocol();
        socket.end();
        if (!cert || !cert.subject) {
          resolve({
            issuer: null, subject: null, validFrom: null, validTo: null,
            daysUntilExpiry: null, serial: null, fingerprint: null, protocol,
            source: "TLS handshake",
            error: "No certificate returned",
          });
          return;
        }
        const validTo = cert.valid_to ? new Date(cert.valid_to) : null;
        const days = validTo
          ? Math.round((validTo.getTime() - Date.now()) / 86400000)
          : null;
        const flatten = (v: unknown): string | null => {
          if (!v) return null;
          if (Array.isArray(v)) return v.length ? String(v[0]) : null;
          return String(v);
        };
        const issuer = flatten(cert.issuer?.CN) || flatten(cert.issuer?.O);
        resolve({
          issuer,
          subject: flatten(cert.subject?.CN),
          validFrom: cert.valid_from || null,
          validTo: cert.valid_to || null,
          daysUntilExpiry: days,
          serial: cert.serialNumber || null,
          fingerprint: cert.fingerprint256 || cert.fingerprint || null,
          protocol,
          source: "Direct TLS handshake",
        });
      }
    );
    socket.on("error", (e) =>
      resolve({
        issuer: null, subject: null, validFrom: null, validTo: null,
        daysUntilExpiry: null, serial: null, fingerprint: null, protocol: null,
        source: "TLS handshake",
        error: e.message,
      })
    );
    socket.on("timeout", () => {
      socket.destroy();
      resolve({
        issuer: null, subject: null, validFrom: null, validTo: null,
        daysUntilExpiry: null, serial: null, fingerprint: null, protocol: null,
        source: "TLS handshake",
        error: "Timeout",
      });
    });
  });
}

async function fetchSubdomains(domain: string): Promise<string[]> {
  // crt.sh - Certificate Transparency log search. Free public service.
  try {
    const res = await fetch(
      `https://crt.sh/?q=${encodeURIComponent("%." + domain)}&output=json`,
      {
        headers: { "User-Agent": "OSWAT-OSINT/1.0" },
        signal: AbortSignal.timeout(15000),
      }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { name_value: string }[];
    const names = new Set<string>();
    data.forEach((d) => {
      d.name_value.split("\n").forEach((n) => {
        const cleaned = n.trim().toLowerCase().replace(/^\*\./, "");
        if (cleaned.endsWith(domain) && cleaned !== domain) names.add(cleaned);
      });
    });
    return Array.from(names).sort().slice(0, 200);
  } catch {
    return [];
  }
}

const SECURITY_HEADER_KEYS = [
  "strict-transport-security",
  "content-security-policy",
  "x-frame-options",
  "x-content-type-options",
  "referrer-policy",
  "permissions-policy",
  "x-xss-protection",
  "cross-origin-opener-policy",
];

const TECH_FINGERPRINTS: { name: string; test: RegExp; on: "html" | "header" }[] = [
  { name: "Next.js", test: /\/_next\/static\//, on: "html" },
  { name: "React", test: /\b__NEXT_DATA__\b|react/i, on: "html" },
  { name: "Vue.js", test: /vue(\.|@)/, on: "html" },
  { name: "Angular", test: /ng-version=|angular/i, on: "html" },
  { name: "Svelte", test: /svelte-/, on: "html" },
  { name: "WordPress", test: /wp-(content|includes)/, on: "html" },
  { name: "Shopify", test: /Shopify\.(theme|shop)/, on: "html" },
  { name: "Drupal", test: /Drupal\.settings/, on: "html" },
  { name: "jQuery", test: /jquery(?:[-.][\d.]+)?\.(min\.)?js/, on: "html" },
  { name: "Tailwind CSS", test: /tailwind/i, on: "html" },
  { name: "Bootstrap", test: /bootstrap(?:[-.][\d.]+)?\.(min\.)?css/, on: "html" },
  { name: "Google Analytics", test: /google-analytics\.com|gtag\(/, on: "html" },
  { name: "Cloudflare", test: /cloudflare/i, on: "header" },
  { name: "Nginx", test: /nginx/i, on: "header" },
  { name: "Apache", test: /apache/i, on: "header" },
  { name: "Vercel", test: /vercel/i, on: "header" },
  { name: "Netlify", test: /netlify/i, on: "header" },
];

async function fetchHttpDetails(domain: string): Promise<{
  headers: { name: string; value: string }[];
  technologies: string[];
}> {
  for (const scheme of ["https", "http"] as const) {
    try {
      const res = await fetch(`${scheme}://${domain}/`, {
        method: "GET",
        redirect: "follow",
        headers: { "User-Agent": "OSWAT-OSINT/1.0" },
        signal: AbortSignal.timeout(10000),
      });
      const html = (await res.text()).slice(0, 200_000);
      const headersList: { name: string; value: string }[] = [];
      res.headers.forEach((value, name) => {
        if (SECURITY_HEADER_KEYS.includes(name.toLowerCase()))
          headersList.push({ name, value });
      });
      const flatHeaders = Array.from(res.headers.entries())
        .map(([k, v]) => `${k}: ${v}`)
        .join("\n");
      const tech = new Set<string>();
      for (const fp of TECH_FINGERPRINTS) {
        const haystack = fp.on === "html" ? html : flatHeaders;
        if (fp.test.test(haystack)) tech.add(fp.name);
      }
      return { headers: headersList, technologies: Array.from(tech) };
    } catch { /* try next scheme */ }
  }
  return { headers: [], technologies: [] };
}

async function fetchWhois(domain: string): Promise<any | null> {
  try {
    const mod: any = await import("whoiser");
    const whoiser = mod.default ?? mod.whoiser ?? mod;
    return await whoiser(domain, { timeout: 12_000, follow: 2 });
  } catch (e: any) {
    return { error: e?.message || "WHOIS unavailable" };
  }
}

export async function analyzeDomain(domain: string): Promise<DomainReport> {
  domain = domain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  const sources: string[] = [];
  const warnings: string[] = [];

  const [whois, a, aaaa, mx, ns, txt, cname, ssl, subdomains, httpDetails] =
    await Promise.all([
      fetchWhois(domain).then((d) => (sources.push("RDAP / WHOIS"), d)),
      safeResolve("A", domain).then((d) => (sources.push("DNS A"), d)),
      safeResolve("AAAA", domain),
      safeResolve("MX", domain),
      safeResolve("NS", domain),
      safeResolve("TXT", domain),
      safeResolve("CNAME", `www.${domain}`),
      fetchSSL(domain).then((d) => (sources.push("TLS handshake"), d)),
      fetchSubdomains(domain).then((d) => (sources.push("crt.sh CT logs"), d)),
      fetchHttpDetails(domain).then((d) => (sources.push("HTTP probe"), d)),
    ]);

  if (a.length === 0) warnings.push("No A records resolved.");
  if (!ssl || ssl.error) warnings.push(`SSL: ${ssl?.error || "unavailable"}`);

  // Optional enrichments — gated by env keys. Run in parallel.
  const ipAddrs = a.map((r) => r.value).slice(0, 3); // throttle reverse lookups
  const [vt, st, ipReps] = await Promise.all([
    vtDomain(domain).catch(() => null),
    stDomain(domain).catch(() => null),
    Promise.all(ipAddrs.map((ip) => abuseIpdbCheck(ip).catch(() => null))).then(
      (xs) => xs.filter((x): x is AbuseReport => !!x)
    ),
  ]);
  if (vt && !vt.warning) sources.push(vt.source);
  if (st && !st.warning) sources.push(st.source);
  if (ipReps.some((r) => !r.warning)) sources.push("AbuseIPDB v2");

  // Merge SecurityTrails subdomains with crt.sh
  const allSubs = Array.from(new Set([...subdomains, ...(st?.subdomains || [])])).sort();

  return {
    domain,
    whois,
    dns: [...a, ...aaaa, ...mx, ...ns, ...txt, ...cname],
    ssl,
    subdomains: allSubs,
    securityHeaders: httpDetails.headers,
    technologies: httpDetails.technologies,
    virustotal: vt,
    securitytrails: st,
    ipReputations: ipReps,
    sources,
    warnings,
  };
}
