// Retry with exponential backoff + jitter. Honors rate-limit headers.

export interface RetryOptions {
  attempts?: number;       // total attempts incl. first
  baseDelayMs?: number;
  maxDelayMs?: number;
  on429?: "honor-retry-after" | "backoff";
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function withRetry<T>(
  fn: () => Promise<T>,
  opts: RetryOptions = {}
): Promise<T> {
  const attempts = opts.attempts ?? 3;
  const base = opts.baseDelayMs ?? 400;
  const max = opts.maxDelayMs ?? 4000;

  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (e: any) {
      lastErr = e;
      const isLast = i === attempts - 1;
      if (isLast) break;
      // If response carries Retry-After, honor it
      const retryAfter = e?.retryAfter ?? e?.response?.headers?.get?.("retry-after");
      if (retryAfter && opts.on429 === "honor-retry-after") {
        const secs = Number(retryAfter) || 1;
        await sleep(Math.min(max, secs * 1000));
      } else {
        const delay = Math.min(max, base * 2 ** i) * (0.6 + Math.random() * 0.8);
        await sleep(delay);
      }
    }
  }
  throw lastErr;
}

export async function fetchJSON<T = unknown>(
  url: string,
  init: RequestInit & { timeoutMs?: number } = {}
): Promise<T> {
  const { timeoutMs = 12000, ...rest } = init;
  const res = await fetch(url, {
    ...rest,
    signal: rest.signal ?? AbortSignal.timeout(timeoutMs),
    headers: {
      Accept: "application/json",
      "User-Agent": "OSWAT-OSINT/1.0",
      ...(rest.headers || {}),
    },
  });
  if (!res.ok) {
    const err: any = new Error(`HTTP ${res.status} ${res.statusText}`);
    err.status = res.status;
    err.retryAfter = res.headers.get("retry-after");
    throw err;
  }
  return (await res.json()) as T;
}
