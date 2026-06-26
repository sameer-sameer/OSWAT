import { NextResponse } from "next/server";
import { log } from "@/lib/logger";
import { classifyError } from "@/lib/error-types";

// Wrap a route handler so every request gets:
// - structured logging (start, ok, fail)
// - timing
// - canonical error envelope on uncaught exceptions
//
// Use:
//   export const GET = wrap("api:intel:phone", async (req) => { ... return NextResponse.json(...) })

export type RouteHandler = (req: Request, ctx?: any) => Promise<Response>;

export function wrap(scope: string, handler: RouteHandler): RouteHandler {
  const l = log(scope);
  return async (req, ctx) => {
    const start = Date.now();
    const url = req.url;
    l.info("req-start", { url });
    try {
      const res = await handler(req, ctx);
      l.info("req-ok", { url, ms: Date.now() - start, status: res.status });
      return res;
    } catch (e: any) {
      const classified = classifyError(e);
      l.error("req-fail", {
        url,
        ms: Date.now() - start,
        status: classified.status,
        err: classified.detail,
        extra: { code: classified.code },
      });
      return NextResponse.json(
        {
          error: classified.message,
          code: classified.code,
          detail: classified.detail,
          scope,
        },
        { status: classified.status && classified.status >= 400 ? classified.status : 500 }
      );
    }
  };
}
