// Best-effort SearchHistory writer. Skips silently if:
//   - the user isn't authenticated (intel routes are open by design)
//   - the database isn't reachable
//
// Each intel route should call this AFTER returning a successful payload.

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { log } from "@/lib/logger";

const l = log("intel:history");

export async function saveSearch(opts: {
  module: string;
  query: string;
  results: unknown;
}): Promise<void> {
  try {
    const user = await getCurrentUser();
    if (!user) return;
    await prisma.searchHistory.create({
      data: {
        userId: user.userId,
        module: opts.module,
        query: opts.query.slice(0, 1024),
        results: (opts.results as Prisma.InputJsonValue) ?? undefined,
      },
    });
  } catch (e: any) {
    // best-effort; do not block a successful intel response on history write failure
    l.warn("save-fail", { extra: { module: opts.module, err: e?.message } });
  }
}
