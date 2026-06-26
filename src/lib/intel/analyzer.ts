// Local rule-based analyzer that summarizes whatever real evidence the user has
// collected so far (their session entities) — never invents data.

export interface Entity {
  type: "username" | "email" | "phone" | "domain" | "ip" | "image" | "url" | "hash";
  value: string;
  metadata?: Record<string, any>;
  source?: string;
  addedAt: string;
  tags?: string[];
  notes?: string;
}

export interface Finding {
  category: "summary" | "observation" | "recommendation" | "gap";
  text: string;
}

export function analyzeEvidence(entities: Entity[]): {
  findings: Finding[];
  stats: Record<string, number>;
} {
  const stats: Record<string, number> = {};
  entities.forEach((e) => (stats[e.type] = (stats[e.type] || 0) + 1));

  const findings: Finding[] = [];

  if (entities.length === 0) {
    findings.push({
      category: "summary",
      text:
        "No evidence has been collected yet. Use the intelligence modules to gather entities, then return here for a synthesis.",
    });
    return { findings, stats };
  }

  findings.push({
    category: "summary",
    text: `Workspace contains ${entities.length} entities across ${Object.keys(stats).length} entity types: ${Object.entries(stats).map(([k, v]) => `${v} ${k}`).join(", ")}.`,
  });

  // Cross-link observations
  const domains = entities.filter((e) => e.type === "domain");
  const emails = entities.filter((e) => e.type === "email");
  const usernames = entities.filter((e) => e.type === "username");

  emails.forEach((em) => {
    const domain = em.value.split("@")[1];
    const matched = domains.find((d) => d.value === domain);
    if (matched) {
      findings.push({
        category: "observation",
        text: `Email "${em.value}" shares its domain with tracked domain "${matched.value}" — confirm whether this is a corporate or personal account.`,
      });
    }
  });

  if (usernames.length >= 2) {
    findings.push({
      category: "observation",
      text: `Multiple usernames captured (${usernames.length}). Check whether they cross-reference (same handle reused, similar variants, common platforms).`,
    });
  }

  // Recommendations
  if (domains.length > 0 && emails.length === 0) {
    findings.push({
      category: "recommendation",
      text: "Enrich the domain entities with email intelligence (run the Email module against common @<domain> formats).",
    });
  }
  if (emails.length > 0 && usernames.length === 0) {
    findings.push({
      category: "recommendation",
      text: "Use the local part of email addresses as candidate usernames and run the Username module to pivot.",
    });
  }
  if (entities.length > 0 && !entities.some((e) => e.type === "image")) {
    findings.push({
      category: "recommendation",
      text: "Attach any related images to the workspace — EXIF metadata can reveal capture device and GPS coordinates.",
    });
  }

  // Gaps
  if (!entities.some((e) => e.type === "hash")) {
    findings.push({
      category: "gap",
      text: "No file hashes tracked. If malware is in scope, compute SHA-256 hashes and reference public sandbox reports.",
    });
  }

  return { findings, stats };
}
