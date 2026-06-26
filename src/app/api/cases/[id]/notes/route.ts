import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { NoteCreate } from "@/lib/validators";
import { assertCsrf } from "@/lib/csrf";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { wrap } from "@/lib/api-wrapper";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = wrap("api:cases:notes:list", async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  rateLimit(`notes:list:${user.userId}:${clientIp(req)}`, limits.intel);
  const row = await prisma.case.findUnique({ where: { id }, select: { userId: true } });
  if (!row || row.userId !== user.userId) {
    return NextResponse.json({ error: "Not found", code: "not_found" }, { status: 404 });
  }
  const notes = await prisma.note.findMany({ where: { caseId: id }, orderBy: { createdAt: "desc" } });
  return NextResponse.json({ notes });
});

export const POST = wrap("api:cases:notes:create", async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  rateLimit(`notes:create:${user.userId}:${clientIp(req)}`, limits.intel);
  await assertCsrf(req);
  const row = await prisma.case.findUnique({ where: { id }, select: { userId: true } });
  if (!row || row.userId !== user.userId) {
    return NextResponse.json({ error: "Not found", code: "not_found" }, { status: 404 });
  }
  const body = NoteCreate.parse(await req.json());
  const note = await prisma.note.create({
    data: { caseId: id, body: body.body, pinned: body.pinned ?? false },
  });
  return NextResponse.json({ note }, { status: 201 });
});
