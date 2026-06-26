"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Wallet, Loader2, Plus } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StateMessage } from "@/components/dashboard/state-message";
import { addEntity, recordSearch } from "@/lib/workspace-store";
import { toast } from "@/components/ui/use-toast";
import type { UpiReport } from "@/lib/intel/upi";

export default function UpiPage() {
  const [vpa, setVpa] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<UpiReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runScan() {
    if (!vpa.trim()) return;
    setLoading(true);
    setData(null);
    setError(null);
    try {
      const res = await fetch(`/api/intel/upi?v=${encodeURIComponent(vpa.trim())}`);
      const json = await res.json();
      if (!res.ok) {
        const detail = json?.code ? `[${json.code}] ${json.error || ""} — ${json.detail || ""}` : json?.error;
        throw new Error(detail || `Lookup failed (HTTP ${res.status})`);
      }
      setData(json as UpiReport);
      recordSearch("upi", vpa.trim());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function saveToWorkspace() {
    if (!data || !data.valid) return;
    addEntity({
      type: "url",
      value: data.vpa,
      metadata: { psp: data.psp, category: data.category, merchantHint: data.merchantHint },
      source: "OSWAT UPI Module",
    });
    toast({ title: "Saved to workspace", description: data.vpa });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="UPI Intelligence"
        description="Parse Indian UPI VPAs — PSP/bank/app detection + merchant heuristics. Offline lookup, no network calls."
        icon={<Wallet className="h-6 w-6" />}
      />

      <Card>
        <CardHeader>
          <CardTitle>Investigate VPA</CardTitle>
          <CardDescription>e.g. <code className="text-neon-blue">alice@okhdfcbank</code> or <code className="text-neon-blue">9876543210@paytm</code></CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              placeholder="username@psp-handle"
              value={vpa}
              onChange={(e) => setVpa(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && runScan()}
              className="flex-1"
            />
            <Button onClick={runScan} disabled={loading || !vpa.trim()} size="lg">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />}
              {loading ? "Parsing…" : "Lookup"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && <StateMessage variant="unavailable" detail={error} />}

      {data && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Parsed VPA</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-sm">
              <Row k="VPA" v={data.vpa} mono />
              <Row k="Valid" v={data.valid ? "Yes" : "No"} badge={data.valid ? "success" : "destructive"} />
              <Row k="Username" v={data.username || "—"} mono />
              <Row k="Handle" v={data.handle || "—"} mono />
              <Row k="Category" v={data.category} />
              <Row k="Merchant hint" v={data.merchantHint ?? "—"} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>PSP / Bank</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-sm">
              <Row k="Provider" v={data.psp.provider ?? "Unknown"} />
              <Row k="Bank" v={data.psp.bank ?? "—"} />
              <Row k="App hint" v={data.psp.appHint ?? "—"} />
              {data.notes.length > 0 && (
                <div className="col-span-2 text-xs text-muted-foreground">
                  Notes: {data.notes.join("; ")}
                </div>
              )}
              {data.warnings.length > 0 && (
                <div className="col-span-2 text-xs text-yellow-300">
                  ⚠ {data.warnings.join("; ")}
                </div>
              )}
              {data.valid && (
                <div className="col-span-2 pt-2">
                  <Button size="sm" variant="glass" onClick={saveToWorkspace}>
                    <Plus className="h-3.5 w-3.5" /> Save to workspace
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  );
}

function Row({ k, v, mono, badge }: { k: string; v: string; mono?: boolean; badge?: "success" | "destructive" }) {
  return (
    <>
      <div className="text-muted-foreground">{k}</div>
      <div className={mono ? "font-mono text-xs" : ""}>
        {badge ? <Badge variant={badge}>{v}</Badge> : v}
      </div>
    </>
  );
}
