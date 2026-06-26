// Investigation analyst. Produces executive summary, technical summary,
// next-step recommendations, and an IOC list — all grounded in actual
// workspace evidence. Optionally enriches via LLM (cites the model).

import type { Entity } from "@/lib/intel/analyzer";
import { correlate, summarizeCorrelation, type Link } from "@/lib/intel/correlation";
import { scoreEntities, type RiskAssessment } from "@/lib/intel/risk";
import { llmChat, llmConfig } from "@/lib/intel/llm";

export interface InvestigationReport {
  executiveSummary: string;
  technicalSummary: string;
  nextSteps: string[];
  iocs: { type: string; value: string; source?: string }[];
  links: Link[];
  risk: RiskAssessment;
  citedSources: string[];
  engine: { provider: string; model: string };
  generatedAt: string;
  warnings: string[];
}

function dedupe<T>(xs: T[]): T[] {
  return Array.from(new Set(xs));
}

function ruleBasedExec(entities: Entity[], risk: RiskAssessment, links: Link[]): string {
  if (entities.length === 0) {
    return "No evidence has been collected. Start by running probes from the intelligence modules and saving entities to the workspace.";
  }
  const types = dedupe(entities.map((e) => e.type));
  const pieces: string[] = [];
  pieces.push(
    `Investigation comprises ${entities.length} entities across ${types.length} type(s): ${types.join(", ")}.`
  );
  pieces.push(
    `Overall risk: ${risk.level.toUpperCase()} (${risk.score}/100) derived from ${risk.signals.length} real evidence signal(s).`
  );
  if (links.length > 0) {
    pieces.push(
      `${links.length} relationship(s) detected between entities (e.g., ${links.slice(0, 2).map((l) => l.type).join(", ")}).`
    );
  } else {
    pieces.push("No cross-entity relationships detected yet — additional pivots may be warranted.");
  }
  if (risk.signals.length === 0) {
    pieces.push("No risk indicators have been collected; this evidence base is informational at this stage.");
  }
  return pieces.join(" ");
}

function ruleBasedTech(entities: Entity[], risk: RiskAssessment, links: Link[]): string {
  const blocks: string[] = [];
  for (const sig of risk.signals.slice(0, 6)) {
    blocks.push(`• [${sig.label}] ${sig.rationale} (source: ${sig.source})`);
  }
  for (const l of links.slice(0, 6)) {
    blocks.push(`• [${l.type}] ${l.rationale}`);
  }
  const sourceList = dedupe(entities.map((e) => e.source || "—"));
  blocks.push(`Sources cited: ${sourceList.join("; ")}.`);
  return blocks.join("\n");
}

function buildNextSteps(entities: Entity[], risk: RiskAssessment, links: Link[]): string[] {
  const steps: string[] = [];
  const has = (t: string) => entities.some((e) => e.type === t);

  if (has("domain") && !has("ip")) {
    steps.push("Resolve A/AAAA records for each tracked domain and pivot the resulting IPs through AbuseIPDB.");
  }
  if (has("email") && !has("username")) {
    steps.push("Use email local-parts as candidate usernames and probe the Username module.");
  }
  if (has("domain") && !risk.signals.some((s) => s.source.includes("VirusTotal"))) {
    steps.push("Submit each tracked domain to VirusTotal to surface community reputation and category tags.");
  }
  if (has("hash") && !risk.signals.some((s) => s.source.includes("MalwareBazaar"))) {
    steps.push("Lookup each SHA-256 hash on MalwareBazaar to identify the malware family.");
  }
  if (links.length === 0 && entities.length >= 3) {
    steps.push("Manually inspect the workspace for soft links (similar names, shared registrants).");
  }
  if (steps.length === 0) {
    steps.push("Consider drafting a written report or expanding to adjacent indicators (sibling domains, related hashes).");
  }
  return steps;
}

function buildIocs(entities: Entity[]) {
  const iocTypes = new Set(["domain", "ip", "hash", "url", "email"]);
  return entities
    .filter((e) => iocTypes.has(e.type))
    .map((e) => ({ type: e.type, value: e.value, source: e.source }));
}

export async function generateInvestigationReport(
  entities: Entity[],
  options: { enrichWithLlm?: boolean } = {}
): Promise<InvestigationReport> {
  const links = correlate(entities);
  const risk = scoreEntities(entities);
  const summary = summarizeCorrelation(entities, links);

  const ruleExec = ruleBasedExec(entities, risk, links);
  const ruleTech = ruleBasedTech(entities, risk, links);
  const nextSteps = buildNextSteps(entities, risk, links);
  const iocs = buildIocs(entities);
  const citedSources = dedupe(entities.map((e) => e.source).filter((x): x is string => !!x));

  let executiveSummary = ruleExec;
  let technicalSummary = ruleTech;
  let engine = { provider: "local-rule-engine", model: "deterministic" };
  const warnings: string[] = [];

  if (options.enrichWithLlm && llmConfig().configured) {
    try {
      const system =
        "You are an elite OSINT investigator. You receive structured evidence and produce a concise executive summary, a technical summary, and clear next steps. NEVER invent indicators that are not in the evidence. NEVER mention sources that are not in the cited list. If evidence is thin, say so plainly.";
      const evidence = JSON.stringify({ entities, links, risk, summary }, null, 2);
      const out = await llmChat({
        system,
        user:
          `Workspace evidence (JSON, ground-truth):\n\n${evidence}\n\n` +
          `Return:\n` +
          `1) ## Executive Summary  (3–5 sentences for a non-technical reader)\n` +
          `2) ## Technical Summary  (bulleted findings, each ending with "(source: <name>)")\n` +
          `3) ## Recommended Next Steps  (numbered list)\n` +
          `Use only the cited sources: ${citedSources.join(", ") || "(none)"}.`,
        temperature: 0.2,
      });
      // Extract sections (best effort)
      const md = out.text;
      executiveSummary = extractSection(md, "Executive Summary") || ruleExec;
      technicalSummary = extractSection(md, "Technical Summary") || ruleTech;
      const llmSteps = extractList(md, "Recommended Next Steps");
      if (llmSteps.length > 0) nextSteps.splice(0, nextSteps.length, ...llmSteps);
      engine = { provider: out.provider, model: out.model };
    } catch (e: any) {
      warnings.push(`LLM enrichment failed (${e?.message || "error"}). Falling back to rule-based analyst.`);
    }
  } else if (options.enrichWithLlm) {
    warnings.push("LLM enrichment requested but no provider configured. Set OPENAI_API_KEY or ANTHROPIC_API_KEY.");
  }

  return {
    executiveSummary,
    technicalSummary,
    nextSteps,
    iocs,
    links,
    risk,
    citedSources,
    engine,
    warnings,
    generatedAt: new Date().toISOString(),
  };
}

function extractSection(md: string, heading: string): string | null {
  const re = new RegExp(`##\\s*${heading}[\\s\\S]*?\\n([\\s\\S]*?)(?=\\n##\\s|\\n*$)`, "i");
  const m = md.match(re);
  return m ? m[1].trim() : null;
}

function extractList(md: string, heading: string): string[] {
  const section = extractSection(md, heading);
  if (!section) return [];
  return section
    .split("\n")
    .map((l) => l.replace(/^\s*(?:\d+[\.\)]|[-*•])\s*/, "").trim())
    .filter(Boolean);
}
