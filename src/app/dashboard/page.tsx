"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, Globe, Loader2, Mail, Network, Phone, Search, Shield, ExternalLink, Image as ImageIcon, Hash } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip as RTooltip } from "recharts";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StateMessage } from "@/components/dashboard/state-message";
import { ApiHealth } from "@/components/dashboard/api-health";
import { getWorkspace } from "@/lib/workspace-store";
import type { Entity } from "@/lib/intel/analyzer";

interface ThreatRecord {
  type: string;
  indicator: string;
  threat: string | null;
  date: string;
  source: string;
}

export default function DashboardPage() {
  const [entities, setEntities] = useState<Entity[]>([]);
  const [threats, setThreats] = useState<ThreatRecord[] | null>(null);
  const [threatErr, setThreatErr] = useState<string | null>(null);
  const [threatLoading, setThreatLoading] = useState(true);

  useEffect(() => {
    setEntities(getWorkspace().entities);
    const handler = () => setEntities(getWorkspace().entities);
    window.addEventListener("oswat:workspace-update", handler);
    return () => window.removeEventListener("oswat:workspace-update", handler);
  }, []);

  async function loadThreats() {
    setThreatLoading(true);
    setThreatErr(null);
    try {
      const res = await fetch("/api/intel/threats", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Feed unavailable");
      setThreats(json.records);
    } catch (e: any) {
      setThreatErr(e.message);
      setThreats(null);
    } finally {
      setThreatLoading(false);
    }
  }

  useEffect(() => { loadThreats(); }, []);

  const counts = entities.reduce((a, e) => {
    a[e.type] = (a[e.type] || 0) + 1;
    return a;
  }, {} as Record<string, number>);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Command Center"
        description="Live OSINT workspace — your evidence, your investigations, real threat feeds."
        icon={<Shield className="h-6 w-6" />}
        badge="LIVE"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard label="IOCs (workspace)" value={(counts.domain || 0) + (counts.ip || 0) + (counts.hash || 0) + (counts.url || 0) + (counts.email || 0)} icon={Hash} accent="blue" />
        <StatCard label="Domains Tracked" value={counts.domain || 0} icon={Globe} accent="purple" />
        <StatCard label="Usernames" value={counts.username || 0} icon={Search} accent="green" />
        <StatCard label="Threat Feed Items" value={threats?.length || 0} icon={Activity} accent="red" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-start justify-between">
              <div>
                <CardTitle>Live Threat Feed</CardTitle>
                <CardDescription>From URLhaus (abuse.ch) — free, no API key</CardDescription>
              </div>
              <Link href="/dashboard/threats">
                <Button variant="ghost" size="sm">View all <ExternalLink className="h-3 w-3" /></Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {threatLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Fetching live feed…
              </div>
            ) : threatErr ? (
              <StateMessage variant="unavailable" detail={threatErr} onRetry={loadThreats} retrying={threatLoading} />
            ) : !threats || threats.length === 0 ? (
              <StateMessage variant="no_data" detail="The upstream feeds returned no indicators in this window." onRetry={loadThreats} />
            ) : (
              <div className="space-y-2">
                {threats.slice(0, 6).map((t, i) => (
                  <div key={i} className="flex items-start justify-between gap-3 rounded-lg border border-white/5 bg-white/[0.02] p-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="default">{t.type}</Badge>
                        <span className="text-xs text-muted-foreground">{t.source}</span>
                      </div>
                      <div className="mt-1 break-all font-mono text-xs">{t.indicator}</div>
                      {t.threat && <div className="mt-1 text-xs text-muted-foreground">{t.threat}</div>}
                    </div>
                    <div className="text-xs text-muted-foreground font-mono shrink-0">{t.date.slice(0, 10)}</div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Run a real probe</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {[
              { href: "/dashboard/username", icon: Search, label: "Probe a Username" },
              { href: "/dashboard/email", icon: Mail, label: "Lookup an Email" },
              { href: "/dashboard/phone", icon: Phone, label: "Parse a Phone" },
              { href: "/dashboard/domain", icon: Globe, label: "Recon a Domain" },
              { href: "/dashboard/image", icon: ImageIcon, label: "Parse Image EXIF" },
              { href: "/dashboard/relationships", icon: Network, label: "Open Graph" },
            ].map((a) => (
              <Link key={a.href} href={a.href}>
                <div className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] p-3 transition-all hover:border-neon-blue/40 hover:bg-neon-blue/5">
                  <div className="flex items-center gap-2">
                    <a.icon className="h-4 w-4 text-neon-blue" />
                    <span className="text-sm">{a.label}</span>
                  </div>
                  <ExternalLink className="h-4 w-4 text-muted-foreground" />
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Threat type distribution</CardTitle>
          <CardDescription>From the live aggregated threat feed (URLhaus + MalwareBazaar + OTX if enabled)</CardDescription>
        </CardHeader>
        <CardContent>
          {!threats || threats.length === 0 ? (
            <div className="text-sm text-muted-foreground">No feed data yet.</div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={Object.entries(
                    (threats as any[]).reduce((a: Record<string, number>, t: any) => {
                      a[t.type] = (a[t.type] || 0) + 1;
                      return a;
                    }, {})
                  ).map(([type, count]) => ({ type, count }))}
                >
                  <CartesianGrid stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="type" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
                  <RTooltip
                    contentStyle={{
                      backgroundColor: "rgba(15,23,42,0.95)",
                      border: "1px solid rgba(0,212,255,0.3)",
                      borderRadius: 8,
                    }}
                  />
                  <Bar dataKey="count" fill="#00d4ff" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <ApiHealth />

      <Card>
        <CardHeader>
          <CardTitle>Workspace Summary</CardTitle>
          <CardDescription>Real entities you've collected in this session</CardDescription>
        </CardHeader>
        <CardContent>
          {entities.length === 0 ? (
            <StateMessage
              variant="empty"
              detail='Open any module above, run a probe, and click "Save to workspace".'
            />
          ) : (
            <div className="flex flex-wrap gap-2">
              {Object.entries(counts).map(([type, n]) => (
                <Badge key={type} variant="default" className="text-xs">
                  {n} {type}{n === 1 ? "" : "s"}
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
