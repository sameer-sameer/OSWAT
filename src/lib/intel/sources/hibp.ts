// Have I Been Pwned integration.
// Two modes:
//   1) Pwned Passwords — FREE, no key (k-anonymity model).
//      Hashes a candidate password with SHA-1, sends first 5 chars only.
//   2) Breaches API — requires HIBP_API_KEY (paid). Optional.

import crypto from "crypto";
import { fetchJSON } from "@/lib/intel/retry";

export interface BreachRecord {
  name: string;
  title: string;
  domain: string;
  breachDate: string;
  pwnCount: number;
  description: string;
  dataClasses: string[];
  source: string;
}

export interface PasswordExposure {
  pwned: boolean;
  count: number;
  source: string;
  warning?: string;
}

export async function checkPwnedPassword(password: string): Promise<PasswordExposure> {
  const hash = crypto.createHash("sha1").update(password).digest("hex").toUpperCase();
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);
  try {
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true", "User-Agent": "OSWAT-OSINT/1.0" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.text();
    for (const line of body.split("\n")) {
      const [s, c] = line.trim().split(":");
      if (s === suffix) {
        return {
          pwned: true,
          count: Number(c) || 0,
          source: "HaveIBeenPwned Pwned Passwords (k-anonymity)",
        };
      }
    }
    return { pwned: false, count: 0, source: "HaveIBeenPwned Pwned Passwords (k-anonymity)" };
  } catch (e: any) {
    return { pwned: false, count: 0, source: "HaveIBeenPwned", warning: e?.message || "fetch failed" };
  }
}

export async function checkAccountBreaches(account: string): Promise<{
  configured: boolean;
  breaches: BreachRecord[];
  source: string;
  warning?: string;
}> {
  const key = process.env.HIBP_API_KEY;
  if (!key) {
    return {
      configured: false,
      breaches: [],
      source: "HaveIBeenPwned (breaches)",
      warning: "Set HIBP_API_KEY (paid) to enable breach lookups; password exposure remains free.",
    };
  }
  try {
    const data = await fetchJSON<any[]>(
      `https://haveibeenpwned.com/api/v3/breachedaccount/${encodeURIComponent(account)}?truncateResponse=false`,
      { headers: { "hibp-api-key": key } }
    );
    return {
      configured: true,
      breaches: (data || []).map((b) => ({
        name: b.Name,
        title: b.Title,
        domain: b.Domain,
        breachDate: b.BreachDate,
        pwnCount: b.PwnCount,
        description: b.Description,
        dataClasses: b.DataClasses || [],
        source: "HaveIBeenPwned",
      })),
      source: "HaveIBeenPwned (breaches)",
    };
  } catch (e: any) {
    if (e?.status === 404) return { configured: true, breaches: [], source: "HaveIBeenPwned (breaches)" };
    return { configured: true, breaches: [], source: "HaveIBeenPwned (breaches)", warning: e?.message || "fetch failed" };
  }
}
