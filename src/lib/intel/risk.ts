// Risk scoring from real signals only. Each signal cites the source that
// produced it. Final score is bounded 0–100 and mapped to a verbal level.

import type { Entity } from "@/lib/intel/analyzer";

export interface RiskSignal {
  value: number;            // contribution to risk, 0..100
  label: string;
  rationale: string;
  source: string;
}

export interface RiskAssessment {
  score: number;            // 0..100
  level: "minimal" | "low" | "medium" | "high" | "critical";
  signals: RiskSignal[];
  ratedAt: string;
}

export function scoreEntities(entities: Entity[]): RiskAssessment {
  const signals: RiskSignal[] = [];

  for (const e of entities) {
    const md: any = e.metadata || {};

    if (e.type === "email") {
      if (md.disposable === true) {
        signals.push({
          value: 35, label: "Disposable email domain",
          rationale: `${e.value} uses a known disposable provider.`,
          source: e.source || "Email module",
        });
      }
      if (md.dmarc === false || md.spf === false) {
        signals.push({
          value: 15, label: "Weak email auth posture",
          rationale: `${e.value}'s domain lacks SPF and/or DMARC records.`,
          source: "DNS TXT",
        });
      }
      if (md.breaches && Array.isArray(md.breaches) && md.breaches.length > 0) {
        signals.push({
          value: Math.min(40, 8 * md.breaches.length), label: "Breach exposure",
          rationale: `${e.value} appears in ${md.breaches.length} known breach(es).`,
          source: "HaveIBeenPwned",
        });
      }
    }

    if (e.type === "domain") {
      const vt = md.virustotal;
      if (vt?.lastAnalysisStats?.malicious > 0) {
        signals.push({
          value: Math.min(60, 10 + vt.lastAnalysisStats.malicious * 6),
          label: "VirusTotal malicious detections",
          rationale: `${e.value} has ${vt.lastAnalysisStats.malicious} malicious detection(s) in VT.`,
          source: "VirusTotal v3",
        });
      }
      if (typeof md.subdomainCount === "number" && md.subdomainCount > 200) {
        signals.push({
          value: 10, label: "Large subdomain footprint",
          rationale: `${md.subdomainCount} subdomains seen in CT logs — investigate for typosquatting / phishing siblings.`,
          source: "crt.sh",
        });
      }
    }

    if (e.type === "ip") {
      const ab = md.abuseipdb;
      if (typeof ab?.abuseConfidenceScore === "number") {
        signals.push({
          value: Math.min(70, ab.abuseConfidenceScore),
          label: "Abuse confidence",
          rationale: `${e.value} has AbuseIPDB confidence ${ab.abuseConfidenceScore}/100.`,
          source: "AbuseIPDB v2",
        });
      }
    }

    if (e.type === "hash") {
      if (md.malwarebazaar?.family || md.malwarebazaar?.signature) {
        signals.push({
          value: 70, label: "Known malware sample",
          rationale: `${e.value.slice(0, 12)}… identified as ${md.malwarebazaar.family || md.malwarebazaar.signature} on MalwareBazaar.`,
          source: "MalwareBazaar",
        });
      }
    }
  }

  // Combine: cap at 100 with diminishing returns
  const raw = signals.reduce((s, x) => s + x.value, 0);
  const score = Math.min(100, Math.round(100 * (1 - Math.exp(-raw / 80))));
  const level: RiskAssessment["level"] =
    score >= 80 ? "critical" :
    score >= 60 ? "high" :
    score >= 40 ? "medium" :
    score >= 20 ? "low" : "minimal";

  return { score, level, signals, ratedAt: new Date().toISOString() };
}
