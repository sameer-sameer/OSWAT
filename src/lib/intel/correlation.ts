// Cross-entity correlation engine. Operates exclusively on real evidence in the
// workspace — never invents links. Produces a typed list of relationships used
// by the relationship graph, the AI assistant, and the report generator.

import type { Entity } from "@/lib/intel/analyzer";

export interface Link {
  from: string;            // entity value
  to: string;
  type: "email_domain" | "username_email" | "hash_image" | "ip_domain" | "url_domain" | "shared_indicator";
  weight: number;          // 0..1 strength
  rationale: string;
  source: string;          // which evidence implied the link
}

export function correlate(entities: Entity[]): Link[] {
  const links: Link[] = [];
  const byType = new Map<string, Entity[]>();
  for (const e of entities) {
    const arr = byType.get(e.type) || [];
    arr.push(e);
    byType.set(e.type, arr);
  }

  // 1) email ↔ domain (local@DOMAIN ↔ tracked domain)
  const emails = byType.get("email") || [];
  const domains = byType.get("domain") || [];
  for (const em of emails) {
    const emDomain = em.value.split("@")[1]?.toLowerCase();
    if (!emDomain) continue;
    const matched = domains.find((d) => d.value.toLowerCase() === emDomain);
    if (matched) {
      links.push({
        from: em.value, to: matched.value, type: "email_domain", weight: 1,
        rationale: `Email "${em.value}" uses the tracked domain "${matched.value}".`,
        source: em.source || "Email + Domain modules",
      });
    }
  }

  // 2) username ↔ email (local part match)
  const usernames = byType.get("username") || [];
  for (const u of usernames) {
    const handle = u.value.toLowerCase();
    const matchedEmails = emails.filter((e) => e.value.split("@")[0].toLowerCase() === handle);
    for (const e of matchedEmails) {
      links.push({
        from: u.value, to: e.value, type: "username_email", weight: 0.8,
        rationale: `Username matches the local part of email "${e.value}".`,
        source: "Local-part match",
      });
    }
  }

  // 3) hash ↔ image
  const hashes = byType.get("hash") || [];
  const images = byType.get("image") || [];
  for (const im of images) {
    const fileHash = (im.metadata as any)?.hashes?.sha256;
    if (!fileHash) continue;
    const matched = hashes.find((h) => h.value.toLowerCase() === String(fileHash).toLowerCase());
    if (matched) {
      links.push({
        from: matched.value, to: im.value, type: "hash_image", weight: 1,
        rationale: `SHA-256 ${matched.value.slice(0, 12)}… matches uploaded image ${im.value}.`,
        source: "Image module",
      });
    }
  }

  // 4) ip ↔ domain (a/aaaa pivots saved as IPs from domain module)
  const ips = byType.get("ip") || [];
  for (const ip of ips) {
    if (ip.source?.startsWith("Resolved from ")) {
      const parent = ip.source.slice("Resolved from ".length);
      const d = domains.find((dd) => dd.value === parent);
      if (d) {
        links.push({
          from: d.value, to: ip.value, type: "ip_domain", weight: 0.95,
          rationale: `IP ${ip.value} resolves from ${d.value} (A/AAAA record).`,
          source: ip.source,
        });
      }
    }
  }

  // 5) url ↔ domain (any URL hostname matches a tracked domain)
  const urls = byType.get("url") || [];
  for (const u of urls) {
    try {
      const host = new URL(u.value).hostname.toLowerCase();
      const d = domains.find((dd) => host === dd.value.toLowerCase() || host.endsWith("." + dd.value.toLowerCase()));
      if (d) {
        links.push({
          from: u.value, to: d.value, type: "url_domain", weight: 0.7,
          rationale: `URL hostname ${host} matches tracked domain ${d.value}.`,
          source: u.source || "URL inspection",
        });
      }
    } catch { /* not a URL */ }
  }

  return links;
}

export function summarizeCorrelation(entities: Entity[], links: Link[]) {
  const counts = entities.reduce(
    (a, e) => ((a[e.type] = (a[e.type] || 0) + 1), a),
    {} as Record<string, number>
  );
  const linkCounts = links.reduce(
    (a, l) => ((a[l.type] = (a[l.type] || 0) + 1), a),
    {} as Record<string, number>
  );
  return { entityCounts: counts, linkCounts, totalLinks: links.length };
}
