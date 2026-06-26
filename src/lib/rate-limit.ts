// In-memory token-bucket rate limiter. Per-key buckets refill continuously.
// For multi-instance deployments, replace with Redis (see lib/storage/redis.ts).

export class RateLimitError extends Error {
  status = 429;
  retryAfterSec: number;
  constructor(retryAfterSec: number) {
    super(`Rate limit exceeded. Retry in ${retryAfterSec}s`);
    this.retryAfterSec = retryAfterSec;
  }
}

interface Bucket {
  tokens: number;
  updatedAt: number;
}

const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();

function sweep() {
  const now = Date.now();
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, b] of buckets) {
    if (now - b.updatedAt > 10 * 60_000) buckets.delete(key);
  }
}

export interface RateLimitOptions {
  capacity: number;
  refillPerSec: number;
}

export function rateLimit(key: string, opts: RateLimitOptions): void {
  sweep();
  const now = Date.now();
  const existing = buckets.get(key);
  const elapsedSec = existing ? (now - existing.updatedAt) / 1000 : 0;
  let tokens = existing
    ? Math.min(opts.capacity, existing.tokens + elapsedSec * opts.refillPerSec)
    : opts.capacity;
  if (tokens < 1) {
    throw new RateLimitError(Math.ceil((1 - tokens) / opts.refillPerSec));
  }
  tokens -= 1;
  buckets.set(key, { tokens, updatedAt: now });
}

export const limits = {
  auth: { capacity: 10, refillPerSec: 10 / 60 },
  intel: { capacity: 30, refillPerSec: 30 / 60 },
  expensive: { capacity: 5, refillPerSec: 5 / 60 },
} as const;

export function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]?.trim() || "0.0.0.0";
  return req.headers.get("x-real-ip") || "0.0.0.0";
}
