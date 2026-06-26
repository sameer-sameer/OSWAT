import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { NoteUpdate } from "@/lib/validators";
import { assertCsrf } from "@/lib/csrf";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { wrap } from "@/lib/api-wrapper";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function loadNote(userId: string, id: string) {
  const note = await prisma.note.findUnique({ where: { id }, include: { case: { select: { userId: true } } } });
  if (!note || note.case.userId !== userId) return null;
  return note;
}

export const PATCH = wrap("api:notes:patch", async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  rateLimit(`note:patch:${user.userId}:${clientIp(req)}`, limits.intel);
  await assertCsrf(req);
  const note = await loadNote(user.userId, id);
  if (!note) return NextResponse.json({ error: "Not found", code: "not_found" }, { status: 404 });
  const body = NoteUpdate.parse(await req.json());
  const updated = await prisma.note.update({ where: { id }, data: body });
  return NextResponse.json({ note: updated });
});

export const DELETE = wrap("api:notes:delete", async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  rateLimit(`note:del:${user.userId}:${clientIp(req)}`, limits.intel);
  await assertCsrf(req);
  const note = await loadNote(user.userId, id);
  if (!note) return NextResponse.json({ error: "Not found", code: "not_found" }, { status: 404 });
  await prisma.note.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
