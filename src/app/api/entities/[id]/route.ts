import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { EntityUpdate } from "@/lib/validators";
import { assertCsrf } from "@/lib/csrf";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { wrap } from "@/lib/api-wrapper";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function loadEntity(userId: string, id: string) {
  const ent = await prisma.entity.findUnique({
    where: { id },
    include: { case: { select: { userId: true } } },
  });
  if (!ent || ent.case.userId !== userId) return null;
  return ent;
}

export const PATCH = wrap("api:entities:patch", async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  rateLimit(`ent:patch:${user.userId}:${clientIp(req)}`, limits.intel);
  await assertCsrf(req);
  const ent = await loadEntity(user.userId, id);
  if (!ent) return NextResponse.json({ error: "Not found", code: "not_found" }, { status: 404 });
  const body = EntityUpdate.parse(await req.json());
  const data: Prisma.EntityUpdateInput = {
    type: body.type,
    value: body.value,
    metadata: body.metadata === undefined ? undefined : (body.metadata as Prisma.InputJsonValue),
    source: body.source,
    confidence: body.confidence,
    riskScore: body.riskScore,
    verification: body.verification,
    tags: body.tags,
    notes: body.notes,
  };
  const updated = await prisma.entity.update({ where: { id }, data });
  return NextResponse.json({ entity: updated });
});

export const DELETE = wrap("api:entities:delete", async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  rateLimit(`ent:del:${user.userId}:${clientIp(req)}`, limits.intel);
  await assertCsrf(req);
  const ent = await loadEntity(user.userId, id);
  if (!ent) return NextResponse.json({ error: "Not found", code: "not_found" }, { status: 404 });
  await prisma.entity.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
