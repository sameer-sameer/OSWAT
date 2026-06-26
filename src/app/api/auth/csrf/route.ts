import { NextResponse } from "next/server";
import { issueCsrfToken } from "@/lib/csrf";
import { wrap } from "@/lib/api-wrapper";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = wrap("api:auth:csrf", async () => {
  const token = await issueCsrfToken();
  return NextResponse.json({ csrfToken: token });
});
