import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { EntityCreate } from "@/lib/validators";
import { assertCsrf } from "@/lib/csrf";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { wrap } from "@/lib/api-wrapper";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = wrap("api:cases:entities:list", async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  rateLimit(`ent:list:${user.userId}:${clientIp(req)}`, limits.intel);
  const row = await prisma.case.findUnique({ where: { id }, select: { userId: true } });
  if (!row || row.userId !== user.userId) {
    return NextResponse.json({ error: "Not found", code: "not_found" }, { status: 404 });
  }
  const entities = await prisma.entity.findMany({ where: { caseId: id }, orderBy: { createdAt: "desc" } });
  return NextResponse.json({ entities });
});

export const POST = wrap("api:cases:entities:create", async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  rateLimit(`ent:create:${user.userId}:${clientIp(req)}`, limits.intel);
  await assertCsrf(req);
  const row = await prisma.case.findUnique({ where: { id }, select: { userId: true } });
  if (!row || row.userId !== user.userId) {
    return NextResponse.json({ error: "Not found", code: "not_found" }, { status: 404 });
  }
  const body = EntityCreate.parse(await req.json());
  const entity = await prisma.entity.create({
    data: {
      caseId: id,
      type: body.type,
      value: body.value,
      metadata: (body.metadata as Prisma.InputJsonValue) ?? undefined,
      source: body.source,
      confidence: body.confidence ?? 0,
      riskScore: body.riskScore ?? 0,
      verification: body.verification,
      tags: body.tags ?? [],
      notes: body.notes,
    },
  });
  return NextResponse.json({ entity }, { status: 201 });
});
