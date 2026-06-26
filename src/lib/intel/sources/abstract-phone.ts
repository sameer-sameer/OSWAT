// AbstractAPI Phone Validation — requires ABSTRACT_PHONE_KEY (free tier).

import { cachedFetch } from "@/lib/intel/cached-fetch";
import { fetchJSON } from "@/lib/intel/retry";

export interface AbstractPhoneReport {
  phone: string;
  valid: boolean | null;
  format: { international: string | null; local: string | null };
  country: { code: string | null; name: string | null; prefix: string | null };
  location: string | null;
  type: string | null;
  carrier: string | null;
  source: string;
  configured: boolean;
  warning?: string;
}

export async function abstractPhoneValidate(phone: string): Promise<AbstractPhoneReport> {
  const key = process.env.ABSTRACT_PHONE_KEY;
  if (!key) return base(phone, false, "ABSTRACT_PHONE_KEY not set (free tier)");
  try {
    const data = await cachedFetch(`abstract-phone:${phone}`, () =>
      fetchJSON<any>(
        `https://phonevalidation.abstractapi.com/v1/?api_key=${encodeURIComponent(key)}&phone=${encodeURIComponent(phone)}`,
        { timeoutMs: 10_000 }
      ),
      { ttlMs: 60 * 60 * 1000 }
    );
    return {
      phone,
      valid: data.valid ?? null,
      format: { international: data.format?.international ?? null, local: data.format?.local ?? null },
      country: { code: data.country?.code ?? null, name: data.country?.name ?? null, prefix: data.country?.prefix ?? null },
      location: data.location ?? null,
      type: data.type ?? null,
      carrier: data.carrier ?? null,
      source: "AbstractAPI Phone Validation",
      configured: true,
    };
  } catch (e: any) {
    return base(phone, true, e?.message || "fetch failed");
  }
}

function base(phone: string, configured: boolean, warning?: string): AbstractPhoneReport {
  return {
    phone, valid: null, format: { international: null, local: null },
    country: { code: null, name: null, prefix: null },
    location: null, type: null, carrier: null,
    source: "AbstractAPI Phone Validation", configured, warning,
  };
}
