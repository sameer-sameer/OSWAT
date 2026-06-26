// Standalone DB smoke test. Run AFTER Postgres is up + migrated:
//   docker compose up -d
//   npx prisma migrate dev --name init
//   node scripts/db-verify.mjs
//
// Exercises every table the app writes to with a real insert → read → delete,
// then prints a PASS/FAIL line per table. Cleans up after itself.

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const results = [];
function ok(t, d = "") { results.push({ table: t, status: "PASS", detail: d }); }
function bad(t, e) { results.push({ table: t, status: "FAIL", detail: e?.message || String(e) }); }

async function main() {
  // sanity: can we connect?
  await prisma.$queryRaw`SELECT 1`;
  console.log("DB connection: OK\n");

  let userId, caseId;

  // User
  try {
    const u = await prisma.user.create({
      data: {
        email: `verify_${Date.now()}@oswat.local`,
        username: `verify_${Date.now()}`,
        password: "x".repeat(60),
        fullName: "DB Verify",
      },
    });
    userId = u.id;
    const back = await prisma.user.findUnique({ where: { id: userId } });
    ok("User", `created+read id=${back.id.slice(0, 8)}`);
  } catch (e) { bad("User", e); }

  // UserSettings
  try {
    const s = await prisma.userSettings.create({
      data: { userId, theme: "dark", defaultModule: "dashboard" },
    });
    ok("UserSettings", `theme=${s.theme}`);
  } catch (e) { bad("UserSettings", e); }

  // Case
  try {
    const c = await prisma.case.create({
      data: { userId, title: "Verify Case", priority: "HIGH", status: "ACTIVE", tags: ["t1", "t2"] },
    });
    caseId = c.id;
    ok("Case", `priority=${c.priority} tags=${c.tags.join(",")}`);
  } catch (e) { bad("Case", e); }

  // Entity
  try {
    const ent = await prisma.entity.create({
      data: { caseId, type: "domain", value: "example.com", source: "verify", riskScore: 42, tags: ["x"] },
    });
    const count = await prisma.entity.count({ where: { caseId } });
    ok("Entity", `risk=${ent.riskScore} count=${count}`);
  } catch (e) { bad("Entity", e); }

  // Note
  try {
    const n = await prisma.note.create({ data: { caseId, body: "verify note", pinned: true } });
    ok("Note", `pinned=${n.pinned}`);
  } catch (e) { bad("Note", e); }

  // TimelineEvent
  try {
    await prisma.timelineEvent.create({
      data: { caseId, occurredAt: new Date(), label: "verify event", source: "verify" },
    });
    ok("TimelineEvent", "created");
  } catch (e) { bad("TimelineEvent", e); }

  // SearchHistory
  try {
    const sh = await prisma.searchHistory.create({
      data: { userId, module: "domain", query: "example.com", results: { dns: 5 } },
    });
    ok("SearchHistory", `module=${sh.module}`);
  } catch (e) { bad("SearchHistory", e); }

  // ApiKeySecret (vault)
  try {
    const k = await prisma.apiKeySecret.create({
      data: { userId, provider: "verify", ciphertext: "iv.tag.ct", hint: "ab…yz" },
    });
    ok("ApiKeySecret", `provider=${k.provider}`);
  } catch (e) { bad("ApiKeySecret", e); }

  // AuditLog
  try {
    await prisma.auditLog.create({
      data: { userId, action: "verify", scope: "script", status: "ok" },
    });
    ok("AuditLog", "created");
  } catch (e) { bad("AuditLog", e); }

  // Cleanup (cascade deletes case→entity/note/timeline, user→settings/history/keys/audit)
  try {
    if (caseId) await prisma.case.delete({ where: { id: caseId } });
    if (userId) await prisma.user.delete({ where: { id: userId } });
    console.log("Cleanup: OK\n");
  } catch (e) {
    console.log("Cleanup warning:", e.message, "\n");
  }

  console.log("TABLE VERIFICATION RESULTS");
  console.log("==========================");
  for (const r of results) {
    console.log(`${r.status === "PASS" ? "✅" : "❌"} ${r.table.padEnd(16)} ${r.detail}`);
  }
  const failed = results.filter((r) => r.status === "FAIL").length;
  console.log(`\n${results.length - failed}/${results.length} tables verified.`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error("DB verification could not run:", e.message);
  console.error("Is Postgres up and migrated? Run: docker compose up -d && npx prisma migrate dev");
  process.exit(2);
});
