import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { CaseUpdate } from "@/lib/validators";
import { assertCsrf } from "@/lib/csrf";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { wrap } from "@/lib/api-wrapper";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function loadOwned(userId: string, id: string) {
  const row = await prisma.case.findUnique({ where: { id } });
  if (!row || row.userId !== userId) return null;
  return row;
}

export const GET = wrap("api:cases:get", async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  rateLimit(`cases:get:${user.userId}:${clientIp(req)}`, limits.intel);
  try {
    const row = await prisma.case.findUnique({
      where: { id },
      include: {
        entities: { orderBy: { createdAt: "desc" } },
        notes: { orderBy: { createdAt: "desc" } },
        evidence: { orderBy: { createdAt: "desc" } },
        events: { orderBy: { occurredAt: "desc" }, take: 200 },
      },
    });
    if (!row || row.userId !== user.userId) {
      return NextResponse.json({ error: "Not found", code: "not_found" }, { status: 404 });
    }
    return NextResponse.json({ case: row });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientInitializationError) {
      return NextResponse.json({ error: "Database unavailable", code: "db_unavailable" }, { status: 503 });
    }
    throw e;
  }
});

export const PATCH = wrap("api:cases:update", async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  rateLimit(`cases:update:${user.userId}:${clientIp(req)}`, limits.intel);
  await assertCsrf(req);
  const owned = await loadOwned(user.userId, id);
  if (!owned) return NextResponse.json({ error: "Not found", code: "not_found" }, { status: 404 });
  const body = CaseUpdate.parse(await req.json());
  const row = await prisma.case.update({ where: { id }, data: body });
  return NextResponse.json({ case: row });
});

export const DELETE = wrap("api:cases:delete", async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  rateLimit(`cases:delete:${user.userId}:${clientIp(req)}`, limits.intel);
  await assertCsrf(req);
  const owned = await loadOwned(user.userId, id);
  if (!owned) return NextResponse.json({ error: "Not found", code: "not_found" }, { status: 404 });
  await prisma.case.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
