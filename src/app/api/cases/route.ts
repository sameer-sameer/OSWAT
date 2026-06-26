import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { CaseCreate } from "@/lib/validators";
import { assertCsrf } from "@/lib/csrf";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { wrap } from "@/lib/api-wrapper";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = wrap("api:cases:list", async (req) => {
  const user = await requireUser();
  rateLimit(`cases:list:${user.userId}:${clientIp(req)}`, limits.intel);
  try {
    const rows = await prisma.case.findMany({
      where: { userId: user.userId },
      orderBy: { updatedAt: "desc" },
      include: { _count: { select: { entities: true, notes: true, evidence: true } } },
    });
    return NextResponse.json({ cases: rows });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientInitializationError) {
      return NextResponse.json({ error: "Database unavailable", code: "db_unavailable" }, { status: 503 });
    }
    throw e;
  }
});

export const POST = wrap("api:cases:create", async (req) => {
  const user = await requireUser();
  rateLimit(`cases:create:${user.userId}:${clientIp(req)}`, limits.intel);
  await assertCsrf(req);
  const body = CaseCreate.parse(await req.json());
  try {
    const row = await prisma.case.create({
      data: {
        userId: user.userId,
        title: body.title,
        description: body.description,
        priority: body.priority,
        tags: body.tags ?? [],
      },
    });
    return NextResponse.json({ case: row }, { status: 201 });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientInitializationError) {
      return NextResponse.json({ error: "Database unavailable", code: "db_unavailable" }, { status: 503 });
    }
    throw e;
  }
});
