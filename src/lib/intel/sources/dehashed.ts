// DeHashed — paid breach search. Requires DEHASHED_EMAIL + DEHASHED_API_KEY.
// API docs: https://www.dehashed.com/docs

import { fetchJSON } from "@/lib/intel/retry";

export interface DehashedEntry {
  id: string;
  email: string | null;
  username: string | null;
  password: string | null;
  hashed_password: string | null;
  name: string | null;
  database_name: string;
}

export interface DehashedReport {
  configured: boolean;
  entries: DehashedEntry[];
  total: number;
  source: string;
  warning?: string;
}

export async function dehashedSearch(query: string): Promise<DehashedReport> {
  const email = process.env.DEHASHED_EMAIL;
  const key = process.env.DEHASHED_API_KEY;
  if (!email || !key) {
    return {
      configured: false,
      entries: [],
      total: 0,
      source: "DeHashed",
      warning: "DEHASHED_EMAIL + DEHASHED_API_KEY not set (paid)",
    };
  }
  try {
    const auth = "Basic " + Buffer.from(`${email}:${key}`).toString("base64");
    const data = await fetchJSON<any>(
      `https://api.dehashed.com/search?query=${encodeURIComponent(query)}&size=100`,
      {
        headers: { Accept: "application/json", Authorization: auth },
        timeoutMs: 15_000,
      }
    );
    const entries: DehashedEntry[] = (data?.entries || []).map((r: any) => ({
      id: String(r.id),
      email: r.email || null,
      username: r.username || null,
      password: r.password || null,
      hashed_password: r.hashed_password || null,
      name: r.name || null,
      database_name: r.database_name || "unknown",
    }));
    return {
      configured: true,
      entries,
      total: data?.total ?? entries.length,
      source: "DeHashed",
    };
  } catch (e: any) {
    return { configured: true, entries: [], total: 0, source: "DeHashed", warning: e?.message || "fetch failed" };
  }
}
