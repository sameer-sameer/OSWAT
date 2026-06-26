// Intelligence X — search for leaked records. Requires INTELX_API_KEY.
// Free tier: limited daily searches. Public endpoint: https://public.intelx.io

import { fetchJSON } from "@/lib/intel/retry";

export interface IntelxRecord {
  systemid: string;
  bucket: string;
  date: string;
  name: string;
  size: number;
  type: string;
}

export interface IntelxReport {
  configured: boolean;
  records: IntelxRecord[];
  total: number;
  source: string;
  warning?: string;
}

export async function intelxSearch(term: string): Promise<IntelxReport> {
  const key = process.env.INTELX_API_KEY;
  if (!key) {
    return {
      configured: false,
      records: [],
      total: 0,
      source: "Intelligence X",
      warning: "INTELX_API_KEY not set (free tier available)",
    };
  }
  try {
    // Step 1: submit the search
    const submit = await fetchJSON<any>(`https://public.intelx.io/intelligent/search`, {
      method: "POST",
      headers: { "x-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        term,
        maxresults: 50,
        media: 0,
        sort: 4,
        terminate: [],
        timeout: 5,
      }),
      timeoutMs: 15_000,
    });
    if (!submit?.id) {
      return { configured: true, records: [], total: 0, source: "Intelligence X", warning: "no search id returned" };
    }
    // Step 2: fetch the result (single poll — Intelligence X typically completes within seconds)
    const data = await fetchJSON<any>(
      `https://public.intelx.io/intelligent/search/result?id=${encodeURIComponent(submit.id)}`,
      { headers: { "x-key": key }, timeoutMs: 15_000 }
    );
    const records: IntelxRecord[] = (data?.records || []).map((r: any) => ({
      systemid: r.systemid,
      bucket: r.bucket,
      date: r.date,
      name: r.name,
      size: r.size,
      type: r.type,
    }));
    return { configured: true, records, total: data?.records?.length ?? 0, source: "Intelligence X" };
  } catch (e: any) {
    return { configured: true, records: [], total: 0, source: "Intelligence X", warning: e?.message || "fetch failed" };
  }
}
