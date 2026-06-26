"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { Image as ImageIcon, Upload, Loader2, MapPin, Camera, Calendar, Plus, Fingerprint, Clock } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SourcePill, Unavailable } from "@/components/dashboard/source-pill";
import { StateMessage } from "@/components/dashboard/state-message";
import { ResultCard } from "@/components/dashboard/result-card";
import { Timeline, type TimelineEvent } from "@/components/dashboard/timeline";
import { imageConfidence, verificationFromConfidence } from "@/lib/intel/confidence";
import { addEntity, recordSearch } from "@/lib/workspace-store";
import { toast } from "@/components/ui/use-toast";

const ImageMap = dynamic(() => import("@/components/dashboard/image-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[320px] items-center justify-center text-muted-foreground">Loading map…</div>
  ),
});

function buildTimeline(exif: any, filename: string): TimelineEvent[] {
  if (!exif) return [];
  const evs: TimelineEvent[] = [];
  const add = (when: any, label: string, detail?: string) => {
    if (!when) return;
    const d = new Date(when);
    if (isNaN(d.getTime())) return;
    evs.push({ when: d.toISOString(), label, detail, source: "EXIF" });
  };
  add(exif.DateTimeOriginal, `Photo captured: ${filename}`, "DateTimeOriginal (camera shutter timestamp)");
  add(exif.CreateDate, "EXIF CreateDate", "Image creation metadata tag");
  add(exif.ModifyDate, "EXIF ModifyDate", "Last metadata modification");
  add(exif.GPSDateStamp, "GPS timestamp recorded", "GPSDateStamp / GPSTimeStamp");
  return evs;
}

interface ImageReport {
  file: { name: string; size: number; type: string };
  hashes: { md5: string; sha1: string; sha256: string };
  exif: any | null;
  sources: string[];
  warnings: string[];
  extractedAt: string;
}

export default function ImagePage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ImageReport | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setLoading(true);
    setError(null);
    setData(null);
    setPreview(URL.createObjectURL(file));
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/intel/image", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok) {
        const detail = json?.code ? `[${json.code}] ${json.error || ""} — ${json.detail || ""}` : json?.error;
        throw new Error(detail || `Parse failed (HTTP ${res.status})`);
      }
      const safe: ImageReport = {
        ...json,
        sources: Array.isArray(json?.sources) ? json.sources : [],
        warnings: Array.isArray(json?.warnings) ? json.warnings : [],
        hashes: json?.hashes || { md5: "", sha1: "", sha256: "" },
        file: json?.file || { name: file.name, size: file.size, type: file.type },
      };
      setData(safe);
      recordSearch("image", file.name);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function saveToWorkspace() {
    if (!data) return;
    addEntity({
      type: "image",
      value: data.file.name,
      metadata: {
        size: data.file.size,
        type: data.file.type,
        hashes: data.hashes,
        hasGps: !!(data.exif?.latitude && data.exif?.longitude),
      },
      source: "OSWAT Image Module",
    });
    addEntity({ type: "hash", value: data.hashes.sha256, source: `SHA-256 of ${data.file.name}` });
    if (data.exif?.latitude && data.exif?.longitude) {
      addEntity({
        type: "url",
        value: `https://www.openstreetmap.org/?mlat=${data.exif.latitude}&mlon=${data.exif.longitude}#map=15/${data.exif.latitude}/${data.exif.longitude}`,
        metadata: { kind: "geo", lat: data.exif.latitude, lng: data.exif.longitude },
        source: `GPS extracted from ${data.file.name}`,
      });
    }
    toast({ title: "Saved to workspace", description: `Image + SHA-256 added.` });
  }

  const exif = data?.exif || {};
  const lat = exif.latitude ?? exif.GPSLatitude ?? null;
  const lng = exif.longitude ?? exif.GPSLongitude ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Image Metadata Analyzer"
        description="Real EXIF extraction with the exifr library — runs locally, no third-party API."
        icon={<ImageIcon className="h-6 w-6" />}
        badge="LIVE"
      />

      <Card>
        <CardHeader>
          <CardTitle>Upload Image</CardTitle>
          <CardDescription>Drop a JPG/PNG/HEIC/WebP. Bytes are hashed and EXIF tags are parsed server-side.</CardDescription>
        </CardHeader>
        <CardContent>
          <div
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
            className="cursor-pointer rounded-xl border-2 border-dashed border-neon-blue/30 bg-neon-blue/[0.02] p-10 text-center transition-colors hover:border-neon-blue/60"
          >
            {loading ? (
              <>
                <Loader2 className="mx-auto h-10 w-10 animate-spin text-neon-blue" />
                <div className="mt-2 text-sm">Parsing EXIF…</div>
              </>
            ) : (
              <>
                <Upload className="mx-auto h-10 w-10 text-neon-blue" />
                <div className="mt-3 font-medium">Drop image or click to upload</div>
                <div className="text-xs text-muted-foreground">Real EXIF parsing via exifr</div>
              </>
            )}
            <input
              type="file"
              accept="image/*"
              ref={inputRef}
              className="hidden"
              onChange={(e) => e.target.files && handleFile(e.target.files[0])}
            />
          </div>
          {error && (
            <div className="mt-3">
              <StateMessage variant="unavailable" detail={error} />
            </div>
          )}
        </CardContent>
      </Card>

      {data && !data.exif && (
        <StateMessage
          variant="no_data"
          detail="No EXIF metadata in the image — it was likely stripped on upload to a social network."
        />
      )}

      {data && (() => {
        const exif: any = data.exif || {};
        const hasGps = !!(exif.latitude && exif.longitude);
        const hasCamera = !!(exif.Make || exif.Model);
        const conf = imageConfidence({ hasExif: !!data.exif, hasGps, hasCamera });
        const verif = verificationFromConfidence(conf);
        return (
          <ResultCard
            title={`Forensic summary for ${data.file.name}`}
            subtitle={`Size: ${(data.file.size / 1024).toFixed(1)} KB · EXIF: ${data.exif ? "present" : "stripped"} · GPS: ${hasGps ? "yes" : "no"}`}
            sources={data.sources}
            timestamp={data.extractedAt}
            confidence={conf}
            verification={verif}
          >
            <div className="text-xs text-muted-foreground">
              All hashing and EXIF parsing runs locally — no third-party upload.
            </div>
          </ResultCard>
        );
      })()}

      {data && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader><CardTitle>Preview</CardTitle></CardHeader>
            <CardContent>
              {preview && <img src={preview} alt={data.file.name} className="w-full rounded-lg" />}
              <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                <div className="break-all">{data.file.name}</div>
                <div>{(data.file.size / 1024).toFixed(1)} KB · {data.file.type || "—"}</div>
              </div>
              <div className="mt-3">
                <Button size="sm" variant="glass" onClick={saveToWorkspace}>
                  <Plus className="h-3 w-3" /> Save to workspace
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Fingerprint className="h-5 w-5 text-neon-blue" /> Hashes</CardTitle>
              <CardDescription>Cross-reference with malware DBs or evidence systems</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <HashRow label="MD5" v={data.hashes.md5} />
              <HashRow label="SHA-1" v={data.hashes.sha1} />
              <HashRow label="SHA-256" v={data.hashes.sha256} />
              <div className="pt-2">
                <SourcePill sources={data.sources} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Camera className="h-5 w-5 text-neon-blue" /> EXIF Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {data.exif ? (
                <>
                  <Row k="Camera make" v={exif.Make || "—"} />
                  <Row k="Camera model" v={exif.Model || "—"} />
                  <Row k="Lens" v={exif.LensModel || exif.Lens || "—"} />
                  <Row k="Software" v={exif.Software || "—"} />
                  <Row k="ISO" v={exif.ISO ? String(exif.ISO) : "—"} />
                  <Row k="Aperture" v={exif.FNumber ? `f/${exif.FNumber}` : "—"} />
                  <Row k="Shutter" v={exif.ExposureTime ? `${exif.ExposureTime}s` : "—"} />
                  <Row k="Focal length" v={exif.FocalLength ? `${exif.FocalLength}mm` : "—"} />
                  <Row k="Captured" v={exif.DateTimeOriginal ? new Date(exif.DateTimeOriginal).toLocaleString() : "—"} />
                </>
              ) : (
                <Unavailable reason="No EXIF metadata present" />
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><MapPin className="h-5 w-5 text-neon-blue" /> Location</CardTitle>
            </CardHeader>
            <CardContent>
              {lat && lng ? (
                <div className="grid gap-3 md:grid-cols-3">
                  <Row k="Latitude" v={String(lat)} mono />
                  <Row k="Longitude" v={String(lng)} mono />
                  <Row k="Altitude" v={exif.GPSAltitude ? `${exif.GPSAltitude}m` : "—"} />
                  <div className="md:col-span-3 flex flex-wrap gap-2">
                    <Badge variant="warning"><Calendar className="mr-1 h-3 w-3" />GPS coordinates detected — strip before sharing.</Badge>
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=15/${lat}/${lng}`}
                      target="_blank" rel="noreferrer"
                      className="text-xs text-neon-blue hover:underline"
                    >
                      View on OpenStreetMap →
                    </a>
                  </div>
                  <div className="md:col-span-3 overflow-hidden rounded-xl border border-white/5">
                    <ImageMap lat={Number(lat)} lng={Number(lng)} label={data.file.name} />
                  </div>
                </div>
              ) : (
                <Unavailable reason="No GPS data in EXIF" />
              )}
            </CardContent>
          </Card>

          {(() => {
            const evs = buildTimeline(data.exif, data.file.name);
            if (evs.length === 0) return null;
            return (
              <Card className="lg:col-span-3">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Clock className="h-5 w-5 text-neon-blue" /> Metadata Timeline</CardTitle>
                  <CardDescription>Reconstructed from EXIF date/time tags</CardDescription>
                </CardHeader>
                <CardContent>
                  <Timeline events={evs} />
                </CardContent>
              </Card>
            );
          })()}

          {data.exif && (
            <Card className="lg:col-span-3">
              <CardHeader><CardTitle>Full EXIF dump</CardTitle></CardHeader>
              <CardContent>
                <pre className="max-h-96 overflow-auto scrollbar-thin rounded bg-black/40 p-3 text-[10px] font-mono leading-relaxed">
                  {JSON.stringify(data.exif, null, 2)}
                </pre>
              </CardContent>
            </Card>
          )}
        </motion.div>
      )}
    </div>
  );
}

function HashRow({ label, v }: { label: string; v: string }) {
  return (
    <div>
      <div className="text-muted-foreground">{label}</div>
      <div className="break-all font-mono">{v}</div>
    </div>
  );
}

function Row({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-white/5 pb-1">
      <div className="text-xs text-muted-foreground">{k}</div>
      <div className={mono ? "font-mono text-xs" : "text-xs"}>{v}</div>
    </div>
  );
}
