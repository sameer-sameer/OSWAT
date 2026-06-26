// In-process TTL cache for upstream OSINT calls. Reduces rate-limit pressure
// and speeds up repeated lookups within a session.

interface Entry<T> { value: T; expiresAt: number }

const store = new Map<string, Entry<unknown>>();
let hits = 0, misses = 0, evictions = 0;

export interface CacheStats { size: number; hits: number; misses: number; evictions: number }

export function cacheStats(): CacheStats {
  return { size: store.size, hits, misses, evictions };
}

export function purgeExpired() {
  const now = Date.now();
  for (const [k, v] of store) {
    if (v.expiresAt <= now) {
      store.delete(k);
      evictions++;
    }
  }
}

export async function cached<T>(
  key: string,
  ttlMs: number,
  fn: () => Promise<T>
): Promise<T> {
  const hit = store.get(key);
  if (hit && hit.expiresAt > Date.now()) {
    hits++;
    return hit.value as T;
  }
  if (hit) { store.delete(key); evictions++; }
  misses++;
  const value = await fn();
  store.set(key, { value: value as unknown, expiresAt: Date.now() + ttlMs });
  return value;
}

export function invalidate(prefix?: string) {
  if (!prefix) { store.clear(); return; }
  for (const k of Array.from(store.keys())) {
    if (k.startsWith(prefix)) store.delete(k);
  }
}
