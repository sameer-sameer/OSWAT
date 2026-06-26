// Hunter.io — requires HUNTER_API_KEY (free tier: 25 req/month).

import { fetchJSON } from "@/lib/intel/retry";

export interface HunterVerification {
  email: string;
  result: string | null;
  score: number | null;
  status: string | null;
  regexp: boolean | null;
  gibberish: boolean | null;
  disposable: boolean | null;
  webmail: boolean | null;
  mx_records: boolean | null;
  smtp_server: boolean | null;
  smtp_check: boolean | null;
  block: boolean | null;
  sources: string;
  configured: boolean;
  warning?: string;
}

export async function hunterVerify(email: string): Promise<HunterVerification> {
  const key = process.env.HUNTER_API_KEY;
  if (!key) {
    return base(email, false, "HUNTER_API_KEY not set (free tier available)");
  }
  try {
    const data = await fetchJSON<any>(
      `https://api.hunter.io/v2/email-verifier?email=${encodeURIComponent(email)}&api_key=${encodeURIComponent(key)}`,
      { timeoutMs: 15_000 }
    );
    const d = data?.data || {};
    return {
      email,
      result: d.result ?? null,
      score: d.score ?? null,
      status: d.status ?? null,
      regexp: d.regexp ?? null,
      gibberish: d.gibberish ?? null,
      disposable: d.disposable ?? null,
      webmail: d.webmail ?? null,
      mx_records: d.mx_records ?? null,
      smtp_server: d.smtp_server ?? null,
      smtp_check: d.smtp_check ?? null,
      block: d.block ?? null,
      sources: "Hunter.io",
      configured: true,
    };
  } catch (e: any) {
    return base(email, true, e?.message || "fetch failed");
  }
}

function base(email: string, configured: boolean, warning?: string): HunterVerification {
  return {
    email, result: null, score: null, status: null, regexp: null, gibberish: null,
    disposable: null, webmail: null, mx_records: null, smtp_server: null, smtp_check: null, block: null,
    sources: "Hunter.io", configured, warning,
  };
}
