import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { TimelineEventCreate } from "@/lib/validators";
import { assertCsrf } from "@/lib/csrf";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { wrap } from "@/lib/api-wrapper";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = wrap("api:cases:timeline:list", async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  rateLimit(`tl:list:${user.userId}:${clientIp(req)}`, limits.intel);
  const row = await prisma.case.findUnique({ where: { id }, select: { userId: true } });
  if (!row || row.userId !== user.userId) {
    return NextResponse.json({ error: "Not found", code: "not_found" }, { status: 404 });
  }
  const events = await prisma.timelineEvent.findMany({
    where: { caseId: id },
    orderBy: { occurredAt: "desc" },
    take: 500,
  });
  return NextResponse.json({ events });
});

export const POST = wrap("api:cases:timeline:create", async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  rateLimit(`tl:create:${user.userId}:${clientIp(req)}`, limits.intel);
  await assertCsrf(req);
  const row = await prisma.case.findUnique({ where: { id }, select: { userId: true } });
  if (!row || row.userId !== user.userId) {
    return NextResponse.json({ error: "Not found", code: "not_found" }, { status: 404 });
  }
  const body = TimelineEventCreate.parse(await req.json());
  const event = await prisma.timelineEvent.create({
    data: {
      caseId: id,
      occurredAt: new Date(body.occurredAt),
      label: body.label,
      detail: body.detail,
      source: body.source,
    },
  });
  return NextResponse.json({ event }, { status: 201 });
});
