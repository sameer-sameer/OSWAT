import { PLATFORMS, Platform } from "./platforms";

export interface PlatformProbe {
  platform: string;
  category: string;
  url: string;
  status: "found" | "not_found" | "unavailable";
  httpStatus: number | null;
  responseTimeMs: number | null;
  source: string;
  error?: string;
}

const USER_AGENT =
  "OSWAT-OSINT/1.0 (Open Source Web Analysis & Threat Intelligence Platform)";

async function probe(platform: Platform, username: string): Promise<PlatformProbe> {
  const url = platform.urlTemplate.replace("{u}", encodeURIComponent(username));
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    // Reddit's JSON endpoint plays nicer than HTML probes.
    const needsBody =
      platform.detection === "content-not" || platform.detection === "content-found";
    const res = await fetch(url, {
      method: needsBody ? "GET" : "HEAD",
      redirect: "follow",
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT, Accept: "*/*" },
    });
    clearTimeout(timer);
    const elapsed = Date.now() - started;
    const httpStatus = res.status;
    let status: PlatformProbe["status"] = "unavailable";

    if (platform.detection === "status") {
      if (httpStatus >= 200 && httpStatus < 300) status = "found";
      else if (httpStatus === 404 || httpStatus === 410) status = "not_found";
      else status = "unavailable";
    } else if (needsBody) {
      const text = await res.text();
      if (platform.detection === "content-not") {
        status = platform.marker && text.includes(platform.marker) ? "not_found" : "found";
      } else {
        status = platform.marker && text.includes(platform.marker) ? "found" : "not_found";
      }
    }

    return {
      platform: platform.name,
      category: platform.category,
      url,
      status,
      httpStatus,
      responseTimeMs: elapsed,
      source: `HTTP probe: ${new URL(url).hostname}`,
    };
  } catch (e: any) {
    clearTimeout(timer);
    return {
      platform: platform.name,
      category: platform.category,
      url,
      status: "unavailable",
      httpStatus: null,
      responseTimeMs: null,
      source: `HTTP probe: ${platform.urlTemplate.replace("{u}", "")}`,
      error: e?.name === "AbortError" ? "Timeout" : (e?.message || "Network error"),
    };
  }
}

export async function enumerateUsername(
  username: string
): Promise<PlatformProbe[]> {
  // Run probes in parallel with a small concurrency cap to be a polite OSINT client.
  const results: PlatformProbe[] = [];
  const queue = [...PLATFORMS];
  const concurrency = 8;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (queue.length > 0) {
        const p = queue.shift();
        if (!p) break;
        results.push(await probe(p, username));
      }
    })
  );
  return results.sort((a, b) => a.platform.localeCompare(b.platform));
}
