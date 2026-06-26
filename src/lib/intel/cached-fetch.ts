// One wrapper that combines TTL cache + retry + in-flight dedupe.
// All upstream provider calls in src/lib/intel/sources/* should use this.

import { cached } from "@/lib/intel/cache";
import { withRetry } from "@/lib/intel/retry";

const inflight = new Map<string, Promise<unknown>>();

export interface CachedFetchOptions {
  ttlMs?: number;       // cache duration; 0 disables cache
  attempts?: number;    // retry attempts
  baseDelayMs?: number;
}

export async function cachedFetch<T>(
  key: string,
  fn: () => Promise<T>,
  opts: CachedFetchOptions = {}
): Promise<T> {
  const { ttlMs = 60_000, attempts = 3, baseDelayMs = 400 } = opts;

  // Dedupe in-flight identical requests
  if (inflight.has(key)) {
    return inflight.get(key) as Promise<T>;
  }

  const run = async () => {
    if (ttlMs > 0) {
      return cached(key, ttlMs, () =>
        withRetry(fn, { attempts, baseDelayMs, on429: "honor-retry-after" })
      );
    }
    return withRetry(fn, { attempts, baseDelayMs, on429: "honor-retry-after" });
  };

  const promise = run().finally(() => inflight.delete(key));
  inflight.set(key, promise);
  return promise as Promise<T>;
}
