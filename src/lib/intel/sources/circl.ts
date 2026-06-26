// CIRCL passive DNS / SSL — requires CIRCL_USER + CIRCL_PASS (free for vetted users).
// If not configured, returns a graceful "configured: false".

function authHeader(): string | null {
  const user = process.env.CIRCL_USER;
  const pass = process.env.CIRCL_PASS;
  if (!user || !pass) return null;
  return "Basic " + Buffer.from(`${user}:${pass}`).toString("base64");
}

export interface PassiveDnsRecord {
  rrname: string;
  rrtype: string;
  rdata: string;
  time_first: number;
  time_last: number;
  count: number;
  source: string;
}

export async function circlPassiveDns(query: string): Promise<{
  records: PassiveDnsRecord[];
  source: string;
  configured: boolean;
  warning?: string;
}> {
  const auth = authHeader();
  if (!auth) {
    return {
      records: [], source: "CIRCL Passive DNS", configured: false,
      warning: "CIRCL_USER / CIRCL_PASS not configured (free vetted access)",
    };
  }
  try {
    const res = await fetch(`https://www.circl.lu/pdns/query/${encodeURIComponent(query)}`, {
      headers: { Authorization: auth, "User-Agent": "OSWAT-OSINT/1.0" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const records: PassiveDnsRecord[] = text
      .split("\n")
      .filter(Boolean)
      .map((l) => {
        try { return { ...JSON.parse(l), source: "CIRCL Passive DNS" } as PassiveDnsRecord; }
        catch { return null; }
      })
      .filter((r): r is PassiveDnsRecord => !!r)
      .slice(0, 200);
    return { records, source: "CIRCL Passive DNS", configured: true };
  } catch (e: any) {
    return { records: [], source: "CIRCL Passive DNS", configured: true, warning: e?.message || "fetch failed" };
  }
}
