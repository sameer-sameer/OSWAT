// Optional Supabase Storage adapter for evidence files (images).
// Activated when SUPABASE_URL + SUPABASE_SERVICE_KEY are set.
// Loaded lazily via dynamic import so the @supabase/supabase-js dependency
// isn't required in dev when storage is disabled.

const BUCKET = process.env.SUPABASE_BUCKET || "osint-images";

export interface SupabaseUploadResult {
  configured: boolean;
  uploaded: boolean;
  publicUrl: string | null;
  path: string | null;
  bucket: string;
  warning?: string;
}

let clientPromise: Promise<any> | null = null;
async function getClient(): Promise<any | null> {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) return null;
  if (clientPromise) return clientPromise;
  clientPromise = (async () => {
    const dyn: (s: string) => Promise<any> = new Function("s", "return import(s)") as any;
    const mod: any = await dyn("@supabase/supabase-js").catch(() => null);
    if (!mod) throw new Error("Install with: npm install @supabase/supabase-js");
    return mod.createClient(url, key, { auth: { persistSession: false } });
  })();
  return clientPromise;
}

export async function uploadImage(opts: {
  buffer: Buffer;
  filename: string;
  mime: string;
  sha256: string;
}): Promise<SupabaseUploadResult> {
  const client = await getClient().catch(() => null as any);
  if (!client) {
    return {
      configured: false,
      uploaded: false,
      publicUrl: null,
      path: null,
      bucket: BUCKET,
      warning: "SUPABASE_URL + SUPABASE_SERVICE_KEY not set (optional)",
    };
  }
  try {
    const safeExt = (opts.filename.split(".").pop() || "bin").replace(/[^a-z0-9]/gi, "").slice(0, 8);
    const path = `${opts.sha256}.${safeExt}`;
    const { error } = await client.storage.from(BUCKET).upload(path, opts.buffer, {
      contentType: opts.mime,
      upsert: true,
    });
    if (error) {
      return {
        configured: true,
        uploaded: false,
        publicUrl: null,
        path,
        bucket: BUCKET,
        warning: error.message || "supabase upload failed",
      };
    }
    const { data } = client.storage.from(BUCKET).getPublicUrl(path);
    return {
      configured: true,
      uploaded: true,
      publicUrl: data?.publicUrl ?? null,
      path,
      bucket: BUCKET,
    };
  } catch (e: any) {
    return {
      configured: true,
      uploaded: false,
      publicUrl: null,
      path: null,
      bucket: BUCKET,
      warning: e?.message || "supabase exception",
    };
  }
}
