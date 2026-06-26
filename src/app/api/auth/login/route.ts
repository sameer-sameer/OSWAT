import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { comparePassword, setAuthCookie } from "@/lib/auth";
import { LoginInput } from "@/lib/validators";
import { wrap } from "@/lib/api-wrapper";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = wrap("api:auth:login", async (req) => {
  rateLimit(`login:${clientIp(req)}`, limits.auth);
  const body = LoginInput.parse(await req.json());

  let user;
  try {
    user = await prisma.user.findUnique({ where: { email: body.email } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientInitializationError) {
      return NextResponse.json(
        { error: "Database unavailable", code: "db_unavailable" },
        { status: 503 }
      );
    }
    throw e;
  }

  if (!user) {
    return NextResponse.json({ error: "Invalid credentials", code: "invalid_credentials" }, { status: 401 });
  }
  const passOk = await comparePassword(body.password, user.password);
  if (!passOk) {
    return NextResponse.json({ error: "Invalid credentials", code: "invalid_credentials" }, { status: 401 });
  }

  await setAuthCookie({ userId: user.id, email: user.email, username: user.username });
  return NextResponse.json({
    ok: true,
    user: { id: user.id, email: user.email, username: user.username },
  });
});
