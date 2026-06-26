// Pure functions that derive a 0-100 confidence score from real evidence.
// All inputs must come from actual probes — never inflate from nothing.

import type { Verification } from "@/components/dashboard/result-card";

export function usernameConfidence(stats: {
  total: number;
  found: number;
  unavailable: number;
}): number {
  if (stats.total === 0) return 0;
  const reachable = stats.total - stats.unavailable;
  if (reachable === 0) return 0;
  // Confidence: how many reachable platforms returned a definitive answer.
  return Math.round((reachable / stats.total) * 100);
}

export function emailConfidence(r: {
  formatValid: boolean;
  mxCount: number;
  spf: boolean;
  dmarc: boolean;
}): number {
  if (!r.formatValid) return 0;
  let score = 30; // format-valid baseline
  if (r.mxCount > 0) score += 40;
  if (r.spf) score += 15;
  if (r.dmarc) score += 15;
  return Math.min(100, score);
}

export function phoneConfidence(r: {
  valid: boolean;
  possible: boolean;
  hasCountry: boolean;
}): number {
  if (r.valid && r.hasCountry) return 95;
  if (r.valid) return 80;
  if (r.possible) return 50;
  return 0;
}

export function domainConfidence(r: {
  hasWhois: boolean;
  dnsRecords: number;
  hasSsl: boolean;
  subdomains: number;
  techCount: number;
}): number {
  let score = 0;
  if (r.dnsRecords > 0) score += 30;
  if (r.hasWhois) score += 25;
  if (r.hasSsl) score += 20;
  if (r.subdomains > 0) score += 15;
  if (r.techCount > 0) score += 10;
  return Math.min(100, score);
}

export function imageConfidence(r: {
  hasExif: boolean;
  hasGps: boolean;
  hasCamera: boolean;
}): number {
  if (!r.hasExif) return 30; // hash + filesize known, but no metadata
  let score = 60;
  if (r.hasCamera) score += 20;
  if (r.hasGps) score += 20;
  return Math.min(100, score);
}

export function verificationFromConfidence(c: number): Verification {
  if (c >= 80) return "verified";
  if (c >= 50) return "partial";
  if (c > 0)   return "unverified";
  return "failed";
}
