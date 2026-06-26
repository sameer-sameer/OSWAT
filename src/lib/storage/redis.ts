// Optional Redis cache. Activated when REDIS_URL is set.
// Same surface as the in-memory cache so callers can swap based on env.

let clientPromise: Promise<any> | null = null;

export interface RedisStatus {
  configured: boolean;
  connected: boolean;
  url?: string;
  warning?: string;
}

async function getClient() {
  if (!process.env.REDIS_URL) {
    throw Object.assign(new Error("REDIS_URL not set"), { configured: false });
  }
  if (clientPromise) return clientPromise;
  clientPromise = (async () => {
    const dyn: (s: string) => Promise<any> = new Function("s", "return import(s)") as any;
    const mod: any = await dyn("redis").catch(() => null);
    if (!mod) throw new Error("redis not installed. Run: npm install redis");
    const client = mod.createClient({ url: process.env.REDIS_URL });
    client.on("error", () => { /* swallow — health probed separately */ });
    await client.connect();
    return client;
  })();
  return clientPromise;
}

export async function redisStatus(): Promise<RedisStatus> {
  if (!process.env.REDIS_URL) {
    return { configured: false, connected: false, warning: "REDIS_URL not set (optional)" };
  }
  try {
    const client = await getClient();
    await client.ping();
    return { configured: true, connected: true, url: process.env.REDIS_URL };
  } catch (e: any) {
    return { configured: true, connected: false, url: process.env.REDIS_URL, warning: e?.message || "connect failed" };
  }
}

export async function redisGet<T>(key: string): Promise<T | null> {
  try {
    const c = await getClient();
    const raw = await c.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch { return null; }
}

export async function redisSet<T>(key: string, value: T, ttlSec = 60): Promise<void> {
  try {
    const c = await getClient();
    await c.set(key, JSON.stringify(value), { EX: ttlSec });
  } catch { /* fail closed */ }
}
