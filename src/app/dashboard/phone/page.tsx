"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Phone, Loader2, MapPin, Signal, Plus } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SourcePill, Unavailable } from "@/components/dashboard/source-pill";
import { StateMessage } from "@/components/dashboard/state-message";
import { ResultCard } from "@/components/dashboard/result-card";
import { ProviderStatus } from "@/components/dashboard/provider-status";
import { AiSummary } from "@/components/dashboard/ai-summary";
import { phoneConfidence, verificationFromConfidence } from "@/lib/intel/confidence";
import { addEntity, recordSearch } from "@/lib/workspace-store";
import { toast } from "@/components/ui/use-toast";
import type { PhoneReport } from "@/lib/intel/phone";

export default function PhonePage() {
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PhoneReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [runAt, setRunAt] = useState<string | null>(null);

  async function runScan() {
    if (!phone.trim()) return;
    setLoading(true);
    setData(null);
    setError(null);
    try {
      const url = `/api/intel/phone?p=${encodeURIComponent(phone.trim())}${country ? `&c=${country}` : ""}`;
      const res = await fetch(url);
      const json = await res.json();
      if (!res.ok) {
        // Detailed error envelope from the wrapper.
        const detail = json?.code ? `[${json.code}] ${json.error || ""} — ${json.detail || ""}` : json?.error;
        throw new Error(detail || `Lookup failed (HTTP ${res.status})`);
      }
      // Defensive: ensure expected shape so render code never sees undefined arrays.
      const safe: PhoneReport = {
        ...json,
        providers: Array.isArray(json?.providers) ? json.providers : [],
        sources: Array.isArray(json?.sources) ? json.sources : [],
        warnings: Array.isArray(json?.warnings) ? json.warnings : [],
      };
      setData(safe);
      setRunAt(new Date().toISOString());
      recordSearch("phone", phone.trim());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function saveToWorkspace() {
    if (!data || !data.e164) return;
    addEntity({
      type: "phone",
      value: data.e164,
      metadata: { country: data.country, type: data.type, valid: data.valid },
      source: "OSWAT Phone Module",
    });
    toast({ title: "Saved to workspace", description: `Phone ${data.e164} added.` });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Phone Intelligence"
        description="Parsing, validation, country & line-type detection via Google's libphonenumber."
        icon={<Phone className="h-6 w-6" />}
        badge="LIVE"
      />

      <Card>
        <CardHeader>
          <CardTitle>Phone Number Lookup</CardTitle>
          <CardDescription>
            Only public metadata (country, line type, validity) is computed locally. Carrier subscriber data requires commercial providers and is intentionally not surfaced.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              placeholder="+1 415 555 0100"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && runScan()}
              className="flex-1"
            />
            <Input
              placeholder="Default country (US, IN, GB)"
              value={country}
              onChange={(e) => setCountry(e.target.value.toUpperCase())}
              className="sm:w-56"
              maxLength={2}
            />
            <Button onClick={runScan} disabled={loading || !phone.trim()} size="lg">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Phone className="h-4 w-4" />}
              {loading ? "Parsing…" : "Lookup"}
            </Button>
            {data?.e164 && (
              <Button variant="glass" size="lg" onClick={saveToWorkspace}>
                <Plus className="h-4 w-4" /> Save
              </Button>
            )}
          </div>
          {error && (
            <div className="mt-3">
              <StateMessage variant="unavailable" detail={error} onRetry={runScan} retrying={loading} />
            </div>
          )}
        </CardContent>
      </Card>

      {data && !data.valid && !data.possible && (
        <StateMessage
          variant="no_data"
          detail="libphonenumber returned no valid or possible parse. Include the country code (e.g. +1 for the US)."
        />
      )}

      {data && !data.valid && data.possible && (
        <StateMessage
          variant="verification"
          detail="Number is structurally possible but failed strict validity rules — region may be required."
        />
      )}

      {data && data.valid && runAt && (() => {
        const conf = phoneConfidence({
          valid: data.valid,
          possible: data.possible,
          hasCountry: !!data.country,
        });
        const verif = verificationFromConfidence(conf);
        return (
          <ResultCard
            title={`Aggregate parse for ${data.e164 || data.raw}`}
            subtitle={`Type: ${data.type || "—"} · Country: ${data.country || "—"} · Calling code: ${data.countryCallingCode || "—"}`}
            sources={data.sources}
            timestamp={runAt}
            confidence={conf}
            verification={verif}
          >
            <div className="text-xs text-muted-foreground">
              Validity is computed by Google&apos;s libphonenumber from country and line-type metadata.
            </div>
          </ResultCard>
        );
      })()}

      {data && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Signal className="h-5 w-5 text-neon-blue" /> Parsed Number
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-sm">
              <Row k="Raw input" v={data.raw} mono />
              <Row k="Valid" v={data.valid ? "Yes" : "No"} badge={data.valid ? "success" : "destructive"} />
              <Row k="Possible" v={data.possible ? "Yes" : "No"} />
              <Row k="Line type" v={data.type || "—"} />
              <Row k="E.164" v={data.e164 || "—"} mono />
              <Row k="National" v={data.national || "—"} mono />
              <Row k="International" v={data.international || "—"} mono />
              <Row k="URI" v={data.uri || "—"} mono />
              <div className="col-span-2 mt-2">
                <SourcePill sources={data.sources} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-neon-blue" /> Origin
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.country ? (
                <>
                  <div className="text-4xl">{flagFor(data.country)}</div>
                  <div className="mt-1 text-xl font-bold">{data.country}</div>
                  <div className="text-xs text-muted-foreground">ISO 3166-1 alpha-2</div>
                  <div className="mt-3 text-sm">Calling code: <span className="font-mono">{data.countryCallingCode}</span></div>
                </>
              ) : (
                <Unavailable reason="Country could not be resolved" />
              )}
            </CardContent>
          </Card>

          {data.providers && data.providers.length > 0 && (
            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle className="text-base">Provider results</CardTitle>
                <CardDescription>
                  Per-provider lookup. Missing keys surface as &quot;API MISSING&quot;; never silent.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-xs uppercase text-muted-foreground">
                      <tr className="border-b border-white/10">
                        <th className="py-2 text-left">Provider</th>
                        <th className="py-2 text-left">Status</th>
                        <th className="py-2 text-left">Valid</th>
                        <th className="py-2 text-left">Country</th>
                        <th className="py-2 text-left">Carrier</th>
                        <th className="py-2 text-left">Line type</th>
                        <th className="py-2 text-left">International</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.providers.map((p, i) => (
                        <tr key={i} className="border-b border-white/5">
                          <td className="py-2 font-mono text-xs">{p.provider}</td>
                          <td className="py-2"><ProviderStatus configured={p.configured} warning={p.warning} /></td>
                          <td className="py-2 text-xs">{p.valid === null || p.valid === undefined ? "—" : p.valid ? "yes" : "no"}</td>
                          <td className="py-2 font-mono text-xs">{p.country || "—"}</td>
                          <td className="py-2 text-xs">{p.carrier || "—"}</td>
                          <td className="py-2 text-xs">{p.lineType || "—"}</td>
                          <td className="py-2 font-mono text-xs">{p.international || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="lg:col-span-3">
            <AiSummary scope="phone" evidence={data} />
          </div>

          {data.warnings.length > 0 && (
            <Card className="lg:col-span-3 border-yellow-500/30">
              <CardContent className="pt-6">
                <ul className="space-y-1 text-sm text-yellow-300">
                  {data.warnings.map((w) => (
                    <li key={w}>⚠ {w}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </motion.div>
      )}
    </div>
  );
}

function flagFor(code: string): string {
  return code
    .toUpperCase()
    .split("")
    .map((c) => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65))
    .join("");
}

function Row({ k, v, mono, badge }: { k: string; v: string; mono?: boolean; badge?: "success" | "destructive" | "warning" }) {
  return (
    <>
      <div className="text-muted-foreground">{k}</div>
      <div className={mono ? "font-mono text-xs" : ""}>
        {badge ? <Badge variant={badge}>{v}</Badge> : v}
      </div>
    </>
  );
}
