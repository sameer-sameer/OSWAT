import { NextResponse } from "next/server";
import crypto from "crypto";
import { wrap } from "@/lib/api-wrapper";
import { rateLimit, limits, clientIp } from "@/lib/rate-limit";
import { uploadImage } from "@/lib/storage/supabase";
import { reverseImageSearch } from "@/lib/intel/sources/google-vision";
import { saveSearch } from "@/lib/intel/save-search";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp", "image/tiff", "image/heic", "image/heif", "image/gif"];
const MAX_BYTES = 25 * 1024 * 1024;

export const POST = wrap("api:intel:image", async (req) => {
  rateLimit(`intel:image:${clientIp(req)}`, limits.expensive);
  const form = await req.formData();
  const file = form.get("file") as File | null;
  if (!file) {
    return NextResponse.json(
      { error: "Missing file", code: "invalid_schema" },
      { status: 400 }
    );
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "File exceeds 25 MB", code: "invalid_schema" },
      { status: 413 }
    );
  }
  if (!ALLOWED_MIME.includes(file.type)) {
    return NextResponse.json(
      { error: `Unsupported MIME ${file.type}`, code: "invalid_schema" },
      { status: 415 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  const sha1 = crypto.createHash("sha1").update(buffer).digest("hex");
  const md5 = crypto.createHash("md5").update(buffer).digest("hex");

  let exifData: any = null;
  const warnings: string[] = [];
  try {
    const exifr = await import("exifr");
    exifData = await exifr.parse(buffer, {
      tiff: true, exif: true, gps: true, iptc: true, icc: true, xmp: true,
      reviveValues: true,
      translateKeys: true,
      translateValues: true,
    });
    if (!exifData) warnings.push("No EXIF metadata present (likely stripped).");
  } catch (e: any) {
    warnings.push(`EXIF parse failed: ${e?.message || "unknown error"}`);
  }

  // Step 1 — upload to Supabase Storage (optional, gated by env)
  const upload = await uploadImage({
    buffer,
    filename: file.name,
    mime: file.type,
    sha256,
  });

  // Step 2 — Google Vision reverse-image search
  // Prefer publicly-reachable imageUri (uploaded URL); fall back to base64 inline.
  const vision = await reverseImageSearch(
    upload.uploaded && upload.publicUrl
      ? { imageUri: upload.publicUrl }
      : { buffer }
  );

  if (!upload.configured) warnings.push(upload.warning ?? "Supabase storage not configured");
  if (upload.configured && !upload.uploaded && upload.warning) warnings.push(`Upload skipped: ${upload.warning}`);
  if (!vision.configured) warnings.push(vision.warning ?? "Google Vision not configured");
  if (vision.configured && vision.warning) warnings.push(`Vision: ${vision.warning}`);

  const sources: string[] = ["Local exifr parser", "Local hash computation (MD5/SHA-1/SHA-256)"];
  if (upload.uploaded) sources.push(`Supabase Storage (${upload.bucket})`);
  if (vision.configured && !vision.warning) sources.push(vision.source);

  await saveSearch({
    module: "image",
    query: sha256,
    results: {
      filename: file.name,
      mime: file.type,
      bytes: buffer.byteLength,
      gps: exifData ? !!(exifData.latitude && exifData.longitude) : false,
      camera: exifData?.Make || null,
      uploadedToSupabase: upload.uploaded,
      reverseMatches: vision.pagesWithMatchingImages.length,
      visuallySimilar: vision.visuallySimilarImages.length,
    },
  });

  return NextResponse.json({
    file: { name: file.name, size: file.size, type: file.type },
    hashes: { md5, sha1, sha256 },
    exif: exifData,
    upload: {
      configured: upload.configured,
      uploaded: upload.uploaded,
      url: upload.publicUrl,
      path: upload.path,
      bucket: upload.bucket,
      warning: upload.warning,
    },
    reverseSearch: vision,
    sources,
    warnings,
    extractedAt: new Date().toISOString(),
  });
});
