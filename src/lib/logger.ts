// Structured logger for OSWAT API routes and lib code.
// Output goes to stdout (process.stdout) as one JSON line per event, so it can
// be ingested by any log aggregator (or just tailed in dev).

interface LogEntry {
  ts: string;
  level: "debug" | "info" | "warn" | "error";
  scope: string;
  msg: string;
  ms?: number;
  status?: number;
  url?: string;
  err?: string;
  extra?: Record<string, unknown>;
}

function emit(entry: LogEntry) {
  try {
    process.stdout.write(JSON.stringify(entry) + "\n");
  } catch {
    // ignore — never let logging crash a request
  }
}

export function log(scope: string) {
  const base = (level: LogEntry["level"]) =>
    (msg: string, extra?: Partial<LogEntry>) =>
      emit({ ts: new Date().toISOString(), level, scope, msg, ...extra });
  return {
    debug: base("debug"),
    info: base("info"),
    warn: base("warn"),
    error: base("error"),
  };
}

// Wrap an async handler with timing + error logging.
export async function withLogging<T>(
  scope: string,
  details: { url?: string; extra?: Record<string, unknown> },
  fn: () => Promise<T>
): Promise<T> {
  const l = log(scope);
  const start = Date.now();
  l.info("start", { url: details.url, extra: details.extra });
  try {
    const result = await fn();
    l.info("ok", { ms: Date.now() - start, url: details.url });
    return result;
  } catch (e: any) {
    l.error("fail", {
      ms: Date.now() - start,
      url: details.url,
      err: e?.message || String(e),
    });
    throw e;
  }
}
