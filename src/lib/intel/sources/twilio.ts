// Twilio Lookup v2 — requires TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN.
// Surfaces only public number metadata (carrier, line-type, country, validity).
// Subscriber PII (name/address) is intentionally not requested.

import { cachedFetch } from "@/lib/intel/cached-fetch";
import { fetchJSON } from "@/lib/intel/retry";

export interface TwilioLookupReport {
  phone: string;
  valid: boolean | null;
  countryCode: string | null;
  carrier: string | null;
  lineType: string | null;
  callerName: null;         // intentionally not requested
  source: string;
  configured: boolean;
  warning?: string;
}

export async function twilioLookup(phone: string): Promise<TwilioLookupReport> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) {
    return base(phone, false, "TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN not set");
  }
  const auth = "Basic " + Buffer.from(`${sid}:${token}`).toString("base64");
  try {
    const data = await cachedFetch(`twilio:${phone}`, () =>
      fetchJSON<any>(
        `https://lookups.twilio.com/v2/PhoneNumbers/${encodeURIComponent(phone)}?Fields=line_type_intelligence`,
        { headers: { Authorization: auth }, timeoutMs: 12_000 }
      ),
      { ttlMs: 60_000 * 60 } // 1h
    );
    return {
      phone,
      valid: typeof data.valid === "boolean" ? data.valid : null,
      countryCode: data.country_code || null,
      carrier: data.line_type_intelligence?.carrier_name || null,
      lineType: data.line_type_intelligence?.type || null,
      callerName: null,
      source: "Twilio Lookup v2",
      configured: true,
    };
  } catch (e: any) {
    return base(phone, true, e?.message || "fetch failed");
  }
}

function base(phone: string, configured: boolean, warning?: string): TwilioLookupReport {
  return {
    phone, valid: null, countryCode: null, carrier: null, lineType: null, callerName: null,
    source: "Twilio Lookup v2", configured, warning,
  };
}
