import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { SettingsUpdate } from "@/lib/validators";
import { assertCsrf } from "@/lib/csrf";
import { wrap } from "@/lib/api-wrapper";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = wrap("api:settings:get", async (req) => {
  const user = await requireUser();
  rateLimit(`settings:get:${user.userId}:${clientIp(req)}`, limits.intel);
  try {
    const settings = await prisma.userSettings.upsert({
      where: { userId: user.userId },
      update: {},
      create: { userId: user.userId },
    });
    return NextResponse.json({ settings });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientInitializationError) {
      return NextResponse.json(
        { error: "Database unavailable", code: "db_unavailable" },
        { status: 503 }
      );
    }
    throw e;
  }
});

export const PATCH = wrap("api:settings:patch", async (req) => {
  const user = await requireUser();
  rateLimit(`settings:patch:${user.userId}:${clientIp(req)}`, limits.intel);
  await assertCsrf(req);
  const body = SettingsUpdate.parse(await req.json());
  try {
    const settings = await prisma.userSettings.upsert({
      where: { userId: user.userId },
      update: body,
      create: { userId: user.userId, ...body },
    });
    return NextResponse.json({ settings });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientInitializationError) {
      return NextResponse.json(
        { error: "Database unavailable", code: "db_unavailable" },
        { status: 503 }
      );
    }
    throw e;
  }
});
