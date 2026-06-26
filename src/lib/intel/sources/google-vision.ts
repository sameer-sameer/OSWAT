// Google Cloud Vision reverse-image / web-detection. Requires GOOGLE_VISION_API_KEY.
// Free quota: 1000 unit/month, then $1.50/1000.
// Two modes:
//   1) imageUri  — preferred when the image is publicly reachable (uploaded to Supabase)
//   2) base64    — fallback for small images (under ~10MB)

import { fetchJSON } from "@/lib/intel/retry";

export interface VisionWebEntity {
  entityId?: string;
  description?: string;
  score?: number;
}
export interface VisionPageMatch {
  url: string;
  pageTitle?: string;
  fullMatchingImages?: { url: string }[];
  partialMatchingImages?: { url: string }[];
}

export interface VisionReport {
  configured: boolean;
  webEntities: VisionWebEntity[];
  pagesWithMatchingImages: VisionPageMatch[];
  fullMatchingImages: { url: string }[];
  partialMatchingImages: { url: string }[];
  visuallySimilarImages: { url: string }[];
  bestGuessLabels: string[];
  source: string;
  warning?: string;
}

function emptyReport(extra?: Partial<VisionReport>): VisionReport {
  return {
    configured: false,
    webEntities: [],
    pagesWithMatchingImages: [],
    fullMatchingImages: [],
    partialMatchingImages: [],
    visuallySimilarImages: [],
    bestGuessLabels: [],
    source: "Google Vision (WEB_DETECTION)",
    ...extra,
  };
}

export async function reverseImageSearch(opts: {
  imageUri?: string | null;
  buffer?: Buffer | null;
}): Promise<VisionReport> {
  const key = process.env.GOOGLE_VISION_API_KEY;
  if (!key) {
    return emptyReport({ configured: false, warning: "GOOGLE_VISION_API_KEY not set (paid)" });
  }
  const image = opts.imageUri
    ? { source: { imageUri: opts.imageUri } }
    : opts.buffer
    ? { content: opts.buffer.toString("base64") }
    : null;
  if (!image) {
    return emptyReport({ configured: true, warning: "no imageUri or buffer provided" });
  }
  try {
    const data = await fetchJSON<any>(
      `https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requests: [{ image, features: [{ type: "WEB_DETECTION", maxResults: 25 }] }],
        }),
        timeoutMs: 20_000,
      }
    );
    const wd = data?.responses?.[0]?.webDetection || {};
    return {
      configured: true,
      webEntities: (wd.webEntities || []).map((e: any) => ({
        entityId: e.entityId, description: e.description, score: e.score,
      })),
      pagesWithMatchingImages: (wd.pagesWithMatchingImages || []).map((p: any) => ({
        url: p.url,
        pageTitle: p.pageTitle,
        fullMatchingImages: p.fullMatchingImages,
        partialMatchingImages: p.partialMatchingImages,
      })),
      fullMatchingImages: wd.fullMatchingImages || [],
      partialMatchingImages: wd.partialMatchingImages || [],
      visuallySimilarImages: wd.visuallySimilarImages || [],
      bestGuessLabels: (wd.bestGuessLabels || []).map((l: any) => l.label).filter(Boolean),
      source: "Google Vision (WEB_DETECTION)",
    };
  } catch (e: any) {
    return emptyReport({ configured: true, warning: e?.message || "fetch failed" });
  }
}
