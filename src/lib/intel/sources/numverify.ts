// Numverify (apilayer) — requires NUMVERIFY_API_KEY (free tier).
// Surfaces only public metadata: country, carrier, line-type, location.
// Subscriber PII is intentionally NEVER surfaced.

import { fetchJSON } from "@/lib/intel/retry";

export interface NumverifyReport {
  raw: string;
  valid: boolean | null;
  international_format: string | null;
  country_code: string | null;
  country_name: string | null;
  location: string | null;
  carrier: string | null;
  line_type: string | null;
  source: string;
  configured: boolean;
  warning?: string;
}

export async function numverifyLookup(phone: string): Promise<NumverifyReport> {
  const key = process.env.NUMVERIFY_API_KEY;
  if (!key) {
    return base(phone, false, "NUMVERIFY_API_KEY not set (free tier available)");
  }
  try {
    const data = await fetchJSON<any>(
      `http://apilayer.net/api/validate?access_key=${encodeURIComponent(key)}&number=${encodeURIComponent(phone)}`,
      { timeoutMs: 12_000 }
    );
    if (data?.success === false) throw new Error(data?.error?.info || "lookup failed");
    return {
      raw: phone,
      valid: typeof data.valid === "boolean" ? data.valid : null,
      international_format: data.international_format || null,
      country_code: data.country_code || null,
      country_name: data.country_name || null,
      location: data.location || null,
      carrier: data.carrier || null,
      line_type: data.line_type || null,
      source: "Numverify",
      configured: true,
    };
  } catch (e: any) {
    return base(phone, true, e?.message || "fetch failed");
  }
}

function base(phone: string, configured: boolean, warning?: string): NumverifyReport {
  return {
    raw: phone, valid: null, international_format: null, country_code: null, country_name: null,
    location: null, carrier: null, line_type: null,
    source: "Numverify", configured, warning,
  };
}
