"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Link2, Loader2, Plus } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StateMessage } from "@/components/dashboard/state-message";
import { addEntity, recordSearch } from "@/lib/workspace-store";
import { toast } from "@/components/ui/use-toast";

interface UrlReport {
  input: string;
  finalUrl: string;
  redirectChain: { from: string; to: string; status: number }[];
  status: number | null;
  contentType: string | null;
  title: string | null;
  meta: Record<string, string>;
  favicon: string | null;
  virusTotal: { configured: boolean; data: any; source: string; warning?: string };
  urlscan: { configured: boolean; data: any; source: string; warning?: string };
  sources: string[];
  warnings: string[];
  fetchedAt: string;
}

export default function UrlPage() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<UrlReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!url.trim()) return;
    setLoading(true); setData(null); setError(null);
    try {
      const res = await fetch(`/api/intel/url?u=${encodeURIComponent(url.trim())}`);
      const json = await res.json();
      if (!res.ok) {
        const msg = json?.detail ? `[${json.code}] ${json.error} — ${json.detail}` : json?.error;
        throw new Error(msg || `HTTP ${res.status}`);
      }
      setData(json as UrlReport);
      recordSearch("url", url.trim());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function saveToWorkspace() {
    if (!data) return;
    addEntity({
      type: "url",
      value: data.finalUrl,
      metadata: {
        status: data.status,
        title: data.title,
        og: { title: data.meta["og:title"], description: data.meta["og:description"] },
        vt: data.virusTotal.configured,
        urlscan: data.urlscan.configured,
      },
      source: "OSWAT URL Module",
    });
    toast({ title: "Saved to workspace", description: data.finalUrl });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="URL Analysis"
        description="Follow redirects, extract OpenGraph/title/favicon, optionally enrich with VirusTotal + urlscan.io."
        icon={<Link2 className="h-6 w-6" />}
      />

      <Card>
        <CardHeader>
          <CardTitle>Investigate URL</CardTitle>
          <CardDescription>http(s) only. Up to 8 redirect hops are followed.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              placeholder="https://example.com/page"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && run()}
              className="flex-1"
            />
            <Button onClick={run} disabled={loading || !url.trim()} size="lg">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
              {loading ? "Probing…" : "Analyze"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && <StateMessage variant="unavailable" detail={error} />}

      {data && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Final destination</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <Row k="Input" v={data.input} mono />
              <Row k="Final URL" v={data.finalUrl} mono />
              <Row k="HTTP status" v={String(data.status ?? "—")} mono />
              <Row k="Content-Type" v={data.contentType || "—"} mono />
              <Row k="Title" v={data.title || "—"} />
              <Row k="Redirect hops" v={String(data.redirectChain.length)} />
              {data.favicon && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <img src={data.favicon} alt="favicon" className="h-4 w-4 rounded-sm" />
                  <span className="font-mono break-all">{data.favicon}</span>
                </div>
              )}
              <Button size="sm" variant="glass" onClick={saveToWorkspace}>
                <Plus className="h-3.5 w-3.5" /> Save to workspace
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>OpenGraph / meta</CardTitle></CardHeader>
            <CardContent>
              {Object.keys(data.meta).length === 0 ? (
                <div className="text-sm text-muted-foreground">No meta tags found.</div>
              ) : (
                <div className="space-y-1 text-xs">
                  {Object.entries(data.meta).slice(0, 30).map(([k, v]) => (
                    <div key={k} className="grid grid-cols-[140px,1fr] gap-2">
                      <span className="text-muted-foreground font-mono">{k}</span>
                      <span className="break-all">{v}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader><CardTitle>Redirect chain</CardTitle></CardHeader>
            <CardContent>
              {data.redirectChain.length === 0 ? (
                <div className="text-sm text-muted-foreground">No redirects.</div>
              ) : (
                <table className="w-full text-xs">
                  <thead className="text-muted-foreground">
                    <tr className="border-b border-white/10">
                      <th className="py-1.5 text-left">#</th>
                      <th className="py-1.5 text-left">From</th>
                      <th className="py-1.5 text-left">To</th>
                      <th className="py-1.5 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.redirectChain.map((h, i) => (
                      <tr key={i} className="border-b border-white/5">
                        <td className="py-1.5">{i + 1}</td>
                        <td className="py-1.5 font-mono break-all">{h.from}</td>
                        <td className="py-1.5 font-mono break-all">{h.to}</td>
                        <td className="py-1.5"><Badge>{h.status}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>VirusTotal</CardTitle></CardHeader>
            <CardContent>
              {!data.virusTotal.configured ? (
                <StateMessage variant="no_data" detail="VIRUSTOTAL_API_KEY not set." />
              ) : data.virusTotal.warning ? (
                <StateMessage variant="unavailable" detail={data.virusTotal.warning} />
              ) : (
                <pre className="max-h-80 overflow-auto rounded-md bg-black/40 p-3 text-[10px]">
                  {JSON.stringify(data.virusTotal.data, null, 2)}
                </pre>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>urlscan.io</CardTitle></CardHeader>
            <CardContent>
              {!data.urlscan.configured ? (
                <StateMessage variant="no_data" detail="URLSCAN_API_KEY not set." />
              ) : data.urlscan.warning ? (
                <StateMessage variant="unavailable" detail={data.urlscan.warning} />
              ) : (
                <pre className="max-h-80 overflow-auto rounded-md bg-black/40 p-3 text-[10px]">
                  {JSON.stringify(data.urlscan.data, null, 2)}
                </pre>
              )}
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  );
}

function Row({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="grid grid-cols-[140px,1fr] gap-2 text-sm">
      <span className="text-muted-foreground">{k}</span>
      <span className={mono ? "font-mono text-xs break-all" : "break-all"}>{v}</span>
    </div>
  );
}
