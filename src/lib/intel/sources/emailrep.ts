// EmailRep.io — free reputation score for an email. Keyless mode available.

import { fetchJSON } from "@/lib/intel/retry";

export interface EmailRepReport {
  email: string;
  reputation: string | null;
  suspicious: boolean | null;
  references: number | null;
  details: Record<string, unknown> | null;
  source: string;
  warning?: string;
}

export async function emailRep(email: string): Promise<EmailRepReport> {
  try {
    const data = await fetchJSON<any>(`https://emailrep.io/${encodeURIComponent(email)}`, {
      headers: { "User-Agent": "OSWAT-OSINT/1.0" },
      timeoutMs: 10_000,
    });
    return {
      email,
      reputation: data.reputation ?? null,
      suspicious: typeof data.suspicious === "boolean" ? data.suspicious : null,
      references: typeof data.references === "number" ? data.references : null,
      details: data.details || null,
      source: "EmailRep.io",
    };
  } catch (e: any) {
    return {
      email,
      reputation: null,
      suspicious: null,
      references: null,
      details: null,
      source: "EmailRep.io",
      warning: e?.message || "fetch failed",
    };
  }
}
