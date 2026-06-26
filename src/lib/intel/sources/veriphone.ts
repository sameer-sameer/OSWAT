// Veriphone — requires VERIPHONE_API_KEY (free tier).

import { cachedFetch } from "@/lib/intel/cached-fetch";
import { fetchJSON } from "@/lib/intel/retry";

export interface VeriphoneReport {
  phone: string;
  valid: boolean | null;
  type: string | null;
  carrier: string | null;
  country: string | null;
  countryCode: string | null;
  international: string | null;
  source: string;
  configured: boolean;
  warning?: string;
}

export async function veriphoneVerify(phone: string): Promise<VeriphoneReport> {
  const key = process.env.VERIPHONE_API_KEY;
  if (!key) return base(phone, false, "VERIPHONE_API_KEY not set (free tier)");
  try {
    const data = await cachedFetch(`veriphone:${phone}`, () =>
      fetchJSON<any>(
        `https://api.veriphone.io/v2/verify?phone=${encodeURIComponent(phone)}&key=${encodeURIComponent(key)}`,
        { timeoutMs: 10_000 }
      ),
      { ttlMs: 60 * 60 * 1000 }
    );
    return {
      phone,
      valid: data.phone_valid ?? null,
      type: data.phone_type ?? null,
      carrier: data.carrier ?? null,
      country: data.country ?? null,
      countryCode: data.country_code ?? null,
      international: data.international_number ?? null,
      source: "Veriphone v2",
      configured: true,
    };
  } catch (e: any) {
    return base(phone, true, e?.message || "fetch failed");
  }
}

function base(phone: string, configured: boolean, warning?: string): VeriphoneReport {
  return {
    phone, valid: null, type: null, carrier: null, country: null, countryCode: null, international: null,
    source: "Veriphone v2", configured, warning,
  };
}
