// Optional Neo4j graph store. Activated when NEO4J_URI is set.
// The driver is loaded lazily so the package isn't required in dev.

import type { Entity } from "@/lib/intel/analyzer";
import type { Link } from "@/lib/intel/correlation";

export interface Neo4jStatus {
  configured: boolean;
  connected: boolean;
  uri?: string;
  warning?: string;
}

let driverPromise: Promise<any> | null = null;

async function getDriver() {
  if (!process.env.NEO4J_URI || !process.env.NEO4J_USER || !process.env.NEO4J_PASSWORD) {
    throw Object.assign(new Error("Neo4j env not set"), { configured: false });
  }
  if (driverPromise) return driverPromise;
  driverPromise = (async () => {
    // Hidden from bundler + TS so the package only needs to be installed
    // in environments that actually enable Neo4j.
    const dyn: (s: string) => Promise<any> = new Function("s", "return import(s)") as any;
    const mod: any = await dyn("neo4j-driver").catch(() => null);
    if (!mod) throw new Error("neo4j-driver not installed. Run: npm install neo4j-driver");
    const driver = mod.driver(
      process.env.NEO4J_URI!,
      mod.auth.basic(process.env.NEO4J_USER!, process.env.NEO4J_PASSWORD!)
    );
    return driver;
  })();
  return driverPromise;
}

export async function neo4jStatus(): Promise<Neo4jStatus> {
  if (!process.env.NEO4J_URI) {
    return { configured: false, connected: false, warning: "NEO4J_URI not set (optional)" };
  }
  try {
    const driver = await getDriver();
    const session = driver.session();
    try { await session.run("RETURN 1"); }
    finally { await session.close(); }
    return { configured: true, connected: true, uri: process.env.NEO4J_URI };
  } catch (e: any) {
    return { configured: true, connected: false, uri: process.env.NEO4J_URI, warning: e?.message || "connect failed" };
  }
}

/**
 * Idempotent MERGE of every entity and every link from the workspace into Neo4j.
 *
 * Schema (created lazily):
 *   (:Entity {type, value, source, addedAt})
 *   (:Entity)-[:LINKS {type, weight, rationale, source}]->(:Entity)
 */
export async function pushToNeo4j(entities: Entity[], links: Link[]) {
  const driver = await getDriver();
  const session = driver.session();
  try {
    await session.executeWrite(async (tx: any) => {
      for (const e of entities) {
        await tx.run(
          "MERGE (n:Entity {type:$type, value:$value}) SET n.source=$source, n.addedAt=$addedAt",
          { type: e.type, value: e.value, source: e.source || null, addedAt: e.addedAt }
        );
      }
      for (const l of links) {
        await tx.run(
          `MATCH (a:Entity {value:$from})
           MATCH (b:Entity {value:$to})
           MERGE (a)-[r:LINKS {type:$type}]->(b)
           SET r.weight=$weight, r.rationale=$rationale, r.source=$source`,
          { from: l.from, to: l.to, type: l.type, weight: l.weight, rationale: l.rationale, source: l.source }
        );
      }
    });
  } finally {
    await session.close();
  }
}
