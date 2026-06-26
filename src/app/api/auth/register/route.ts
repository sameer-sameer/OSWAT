import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword, setAuthCookie } from "@/lib/auth";
import { RegisterInput } from "@/lib/validators";
import { wrap } from "@/lib/api-wrapper";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = wrap("api:auth:register", async (req) => {
  rateLimit(`register:${clientIp(req)}`, limits.auth);
  const body = RegisterInput.parse(await req.json());

  let user;
  try {
    const hash = await hashPassword(body.password);
    user = await prisma.user.create({
      data: {
        email: body.email,
        username: body.username,
        password: hash,
        fullName: body.fullName ?? body.username,
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientInitializationError) {
      return NextResponse.json({ error: "Database unavailable", code: "db_unavailable" }, { status: 503 });
    }
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return NextResponse.json({ error: "Email or username already taken", code: "duplicate" }, { status: 409 });
    }
    throw e;
  }

  await setAuthCookie({ userId: user.id, email: user.email, username: user.username });
  return NextResponse.json(
    { ok: true, user: { id: user.id, email: user.email, username: user.username } },
    { status: 201 }
  );
});
