import dns from "dns/promises";
import crypto from "crypto";
import { emailRep, type EmailRepReport } from "@/lib/intel/sources/emailrep";
import { checkAccountBreaches, type BreachRecord } from "@/lib/intel/sources/hibp";
import { hunterVerify, type HunterVerification } from "@/lib/intel/sources/hunter";

export interface EmailReport {
  email: string;
  local: string;
  domain: string;
  formatValid: boolean;
  mx: { exchange: string; priority: number }[] | null;
  spf: string | null;
  dmarc: string | null;
  mta_sts: string | null;
  dkimNote: string;
  gravatar: { hash: string; url: string; exists: boolean | null };
  disposable: boolean | null;
  reputation: EmailRepReport | null;
  breaches: {
    configured: boolean;
    records: BreachRecord[];
    source: string;
    warning?: string;
  };
  hunter: HunterVerification | null;
  sources: string[];
  warnings: string[];
}

const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com", "guerrillamail.com", "10minutemail.com", "tempmail.com",
  "throwawaymail.com", "yopmail.com", "trashmail.com", "fakemail.net",
  "getnada.com", "maildrop.cc", "sharklasers.com", "dispostable.com",
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function safeResolveTxt(name: string): Promise<string[][] | null> {
  try { return await dns.resolveTxt(name); } catch { return null; }
}

async function checkGravatar(hash: string): Promise<boolean | null> {
  try {
    const res = await fetch(`https://www.gravatar.com/avatar/${hash}?d=404`, {
      method: "HEAD",
      signal: AbortSignal.timeout(6000),
    });
    return res.status === 200;
  } catch {
    return null;
  }
}

export async function analyzeEmail(email: string): Promise<EmailReport> {
  const sources: string[] = [];
  const warnings: string[] = [];
  email = email.trim();
  const formatValid = EMAIL_RE.test(email);
  const [local, domain] = email.split("@");

  let mx: EmailReport["mx"] = null;
  let spf: string | null = null;
  let dmarc: string | null = null;
  let mta_sts: string | null = null;

  if (formatValid && domain) {
    try {
      const records = await dns.resolveMx(domain);
      mx = records
        .sort((a, b) => a.priority - b.priority)
        .map((r) => ({ exchange: r.exchange, priority: r.priority }));
      sources.push(`DNS MX (${domain})`);
    } catch (e: any) {
      warnings.push(`MX lookup failed for ${domain}: ${e?.code || e?.message}`);
    }

    const spfTxt = await safeResolveTxt(domain);
    if (spfTxt) {
      spf = spfTxt.flat().find((s) => s.startsWith("v=spf1")) || null;
      sources.push(`DNS TXT (${domain})`);
    }
    const dmarcTxt = await safeResolveTxt(`_dmarc.${domain}`);
    if (dmarcTxt) {
      dmarc = dmarcTxt.flat().find((s) => s.startsWith("v=DMARC1")) || null;
      sources.push(`DNS TXT (_dmarc.${domain})`);
    }
    const mtaTxt = await safeResolveTxt(`_mta-sts.${domain}`);
    if (mtaTxt) {
      mta_sts = mtaTxt.flat().find((s) => s.startsWith("v=STSv1")) || null;
    }
  }

  const hash = crypto.createHash("md5").update(email.toLowerCase()).digest("hex");
  const gravatarUrl = `https://www.gravatar.com/avatar/${hash}`;
  const gravatarExists = formatValid ? await checkGravatar(hash) : null;
  if (gravatarExists !== null) sources.push("Gravatar HEAD probe");

  const disposable = domain ? DISPOSABLE_DOMAINS.has(domain.toLowerCase()) : null;

  // Optional / public-key-free enrichments run in parallel.
  const [reputation, breaches, hunter] = await Promise.all([
    formatValid ? emailRep(email).catch(() => null) : Promise.resolve(null),
    formatValid ? checkAccountBreaches(email) : Promise.resolve({ configured: false, breaches: [], source: "HaveIBeenPwned", warning: "skipped" }),
    formatValid ? hunterVerify(email).catch(() => null) : Promise.resolve(null),
  ]);

  if (reputation && !reputation.warning) sources.push(reputation.source);
  if (breaches.configured) sources.push(breaches.source);
  if (hunter?.configured) sources.push(hunter.sources);

  return {
    email,
    local: local || "",
    domain: domain || "",
    formatValid,
    mx,
    spf,
    dmarc,
    mta_sts,
    dkimNote:
      "DKIM uses a per-selector subdomain (selector._domainkey.<domain>). Provide a selector to inspect a specific DKIM record.",
    gravatar: { hash, url: gravatarUrl, exists: gravatarExists },
    disposable,
    reputation,
    breaches: {
      configured: breaches.configured,
      records: breaches.breaches,
      source: breaches.source,
      warning: breaches.warning,
    },
    hunter,
    sources,
    warnings,
  };
}
