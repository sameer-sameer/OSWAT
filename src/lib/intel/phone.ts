// Phone intelligence. Always parses with libphonenumber-js. Optionally enriches
// with Numverify / Twilio Lookup / Veriphone / AbstractAPI when their keys are
// configured. Subscriber PII is intentionally NEVER surfaced.

import {
  parsePhoneNumberFromString,
  getCountryCallingCode,
  CountryCode,
} from "libphonenumber-js";
import { numverifyLookup, type NumverifyReport } from "@/lib/intel/sources/numverify";
import { twilioLookup, type TwilioLookupReport } from "@/lib/intel/sources/twilio";
import { veriphoneVerify, type VeriphoneReport } from "@/lib/intel/sources/veriphone";
import { abstractPhoneValidate, type AbstractPhoneReport } from "@/lib/intel/sources/abstract-phone";

export interface PhoneProviderResult {
  provider: string;
  configured: boolean;
  warning?: string;
  valid?: boolean | null;
  carrier?: string | null;
  lineType?: string | null;
  country?: string | null;
  international?: string | null;
  source: string;
}

export interface PhoneReport {
  raw: string;
  e164: string | null;
  national: string | null;
  international: string | null;
  uri: string | null;
  valid: boolean;
  possible: boolean;
  country: string | null;
  countryCallingCode: string | null;
  type: string | null;
  carrier: string | null;
  lineType: string | null;
  region: string | null;
  providers: PhoneProviderResult[];
  sources: string[];
  warnings: string[];
}

function mergeFirst<T>(values: (T | null | undefined)[]): T | null {
  for (const v of values) if (v !== null && v !== undefined && v !== "") return v;
  return null;
}

function normalizeNumverify(r: NumverifyReport): PhoneProviderResult {
  return {
    provider: r.source, configured: r.configured, warning: r.warning,
    valid: r.valid, carrier: r.carrier, lineType: r.line_type,
    country: r.country_code, international: r.international_format,
    source: r.source,
  };
}
function normalizeTwilio(r: TwilioLookupReport): PhoneProviderResult {
  return {
    provider: r.source, configured: r.configured, warning: r.warning,
    valid: r.valid, carrier: r.carrier, lineType: r.lineType,
    country: r.countryCode, international: null,
    source: r.source,
  };
}
function normalizeVeriphone(r: VeriphoneReport): PhoneProviderResult {
  return {
    provider: r.source, configured: r.configured, warning: r.warning,
    valid: r.valid, carrier: r.carrier, lineType: r.type,
    country: r.countryCode, international: r.international,
    source: r.source,
  };
}
function normalizeAbstract(r: AbstractPhoneReport): PhoneProviderResult {
  return {
    provider: r.source, configured: r.configured, warning: r.warning,
    valid: r.valid, carrier: r.carrier, lineType: r.type,
    country: r.country.code, international: r.format.international,
    source: r.source,
  };
}

export async function analyzePhone(raw: string, defaultCountry?: string): Promise<PhoneReport> {
  const sources: string[] = ["libphonenumber-js"];
  const warnings: string[] = [];
  const trimmed = raw.trim();
  const parsed = parsePhoneNumberFromString(
    trimmed,
    defaultCountry ? (defaultCountry as CountryCode) : undefined
  );

  if (!parsed) {
    return {
      raw: trimmed,
      e164: null, national: null, international: null, uri: null,
      valid: false, possible: false,
      country: null, countryCallingCode: null, type: null,
      carrier: null, lineType: null, region: null,
      providers: [], sources,
      warnings: ["Unable to parse phone number. Include the country code (e.g. +1 415 555 0100)."],
    };
  }

  let ccc: string | null = null;
  if (parsed.country) {
    try { ccc = "+" + getCountryCallingCode(parsed.country); } catch {}
  }

  const e164 = parsed.format("E.164");

  // Fan out to every optional provider in parallel. Each gracefully reports
  // its configured/warning state — they never throw.
  const [nv, tw, vp, ap] = await Promise.all([
    numverifyLookup(e164).catch(() => null),
    twilioLookup(e164).catch(() => null),
    veriphoneVerify(e164).catch(() => null),
    abstractPhoneValidate(e164).catch(() => null),
  ]);

  const providerResults: PhoneProviderResult[] = [];
  if (nv) providerResults.push(normalizeNumverify(nv));
  if (tw) providerResults.push(normalizeTwilio(tw));
  if (vp) providerResults.push(normalizeVeriphone(vp));
  if (ap) providerResults.push(normalizeAbstract(ap));

  providerResults.filter((r) => r.configured && !r.warning).forEach((r) => sources.push(r.source));

  const carrier = mergeFirst(providerResults.map((r) => r.carrier));
  const lineType = mergeFirst(providerResults.map((r) => r.lineType)) || parsed.getType() || null;

  return {
    raw: trimmed,
    e164,
    national: parsed.formatNational(),
    international: parsed.formatInternational(),
    uri: parsed.getURI(),
    valid: parsed.isValid(),
    possible: parsed.isPossible(),
    country: parsed.country || mergeFirst(providerResults.map((r) => r.country)) || null,
    countryCallingCode: ccc,
    type: parsed.getType() || null,
    carrier,
    lineType,
    region: nv?.location || null,
    providers: providerResults,
    sources,
    warnings,
  };
}
