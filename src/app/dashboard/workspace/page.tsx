"use client";

import { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import {
  Briefcase, Trash2, Plus, AtSign, Globe, Phone,
  Image as ImageIcon, Hash, ServerCog, ExternalLink,
  Loader2, FileText, ChevronRight,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { StateMessage } from "@/components/dashboard/state-message";
import { toast } from "@/components/ui/use-toast";

interface EntityRow {
  id: string;
  type: string;
  value: string;
  source: string | null;
  confidence: number;
  riskScore: number;
  tags: string[];
  notes: string | null;
  createdAt: string;
}
interface NoteRow {
  id: string; body: string; pinned: boolean; createdAt: string;
}
interface CaseSummary {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  tags: string[];
  updatedAt: string;
  _count: { entities: number; notes: number; evidence: number };
}
interface CaseDetail extends CaseSummary {
  entities: EntityRow[];
  notes: NoteRow[];
  events: any[];
}

const TYPE_ICONS: Record<string, any> = {
  username: AtSign, email: AtSign, domain: Globe, phone: Phone,
  image: ImageIcon, hash: Hash, ip: ServerCog, url: ExternalLink,
};

async function csrf(): Promise<string> {
  const r = await fetch("/api/auth/csrf", { credentials: "include" });
  return (await r.json()).csrfToken as string;
}

export default function WorkspacePage() {
  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<CaseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [authIssue, setAuthIssue] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPriority, setNewPriority] = useState("MEDIUM");
  const [creating, setCreating] = useState(false);

  const [entType, setEntType] = useState("domain");
  const [entValue, setEntValue] = useState("");
  const [noteBody, setNoteBody] = useState("");

  const loadCases = useCallback(async () => {
    setLoading(true);
    setAuthIssue(null);
    try {
      const res = await fetch("/api/cases", { credentials: "include" });
      if (res.status === 401) { setAuthIssue("Sign in to manage cases."); setCases([]); return; }
      if (res.status === 503) { setAuthIssue("Database unavailable — start Postgres and run prisma migrate dev."); setCases([]); return; }
      if (!res.ok) throw new Error((await res.json()).error || `HTTP ${res.status}`);
      const data = await res.json();
      setCases(data.cases);
      setSelected((prev) => prev || (data.cases.length > 0 ? data.cases[0].id : null));
    } catch (e: any) {
      toast({ title: "Load failed", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, []);
  const loadDetail = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/cases/${id}`, { credentials: "include" });
      if (!res.ok) throw new Error((await res.json()).error || `HTTP ${res.status}`);
      const data = await res.json();
      setDetail(data.case);
    } catch (e: any) {
      toast({ title: "Load detail failed", description: e.message, variant: "destructive" });
    }
  }, []);
  useEffect(() => { loadCases(); }, [loadCases]);
  useEffect(() => { if (selected) loadDetail(selected); }, [selected, loadDetail]);

  async function createCase() {
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const token = await csrf();
      const res = await fetch("/api/cases", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "x-csrf-token": token },
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newDesc.trim() || undefined,
          priority: newPriority,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || `HTTP ${res.status}`);
      const data = await res.json();
      setCreateOpen(false); setNewTitle(""); setNewDesc("");
      await loadCases();
      setSelected(data.case.id);
      toast({ title: "Case created", description: data.case.title });
    } catch (e: any) {
      toast({ title: "Create failed", description: e.message, variant: "destructive" });
    } finally { setCreating(false); }
  }

  async function deleteCase(id: string) {
    if (!confirm("Delete this case and all its entities?")) return;
    try {
      const token = await csrf();
      const res = await fetch(`/api/cases/${id}`, {
        method: "DELETE",
        credentials: "include",
        headers: { "x-csrf-token": token },
      });
      if (!res.ok) throw new Error((await res.json()).error || `HTTP ${res.status}`);
      if (selected === id) { setSelected(null); setDetail(null); }
      await loadCases();
    } catch (e: any) {
      toast({ title: "Delete failed", description: e.message, variant: "destructive" });
    }
  }

  async function addEntityToCase() {
    if (!selected || !entValue.trim()) return;
    try {
      const token = await csrf();
      const res = await fetch(`/api/cases/${selected}/entities`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "x-csrf-token": token },
        body: JSON.stringify({ type: entType, value: entValue.trim(), source: "Workspace UI" }),
      });
      if (!res.ok) throw new Error((await res.json()).error || `HTTP ${res.status}`);
      setEntValue("");
      await loadDetail(selected);
    } catch (e: any) {
      toast({ title: "Add failed", description: e.message, variant: "destructive" });
    }
  }

  async function removeEntityFromCase(entityId: string) {
    try {
      const token = await csrf();
      const res = await fetch(`/api/entities/${entityId}`, {
        method: "DELETE",
        credentials: "include",
        headers: { "x-csrf-token": token },
      });
      if (!res.ok) throw new Error((await res.json()).error || `HTTP ${res.status}`);
      if (selected) await loadDetail(selected);
    } catch (e: any) {
      toast({ title: "Remove failed", description: e.message, variant: "destructive" });
    }
  }

  async function addNote() {
    if (!selected || !noteBody.trim()) return;
    try {
      const token = await csrf();
      const res = await fetch(`/api/cases/${selected}/notes`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "x-csrf-token": token },
        body: JSON.stringify({ body: noteBody.trim() }),
      });
      if (!res.ok) throw new Error((await res.json()).error || `HTTP ${res.status}`);
      setNoteBody("");
      await loadDetail(selected);
    } catch (e: any) {
      toast({ title: "Add note failed", description: e.message, variant: "destructive" });
    }
  }

  function exportJson() {
    if (!selected) return;
    window.open(`/api/cases/${selected}/export?format=json`, "_blank");
  }
  function exportCsv() {
    if (!selected) return;
    window.open(`/api/cases/${selected}/export?format=csv`, "_blank");
  }

  if (authIssue) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Investigation Workspace"
          description="DB-backed cases, entities, notes, timeline — persists across sessions."
          icon={<Briefcase className="h-6 w-6" />}
        />
        <StateMessage variant="unavailable" detail={authIssue} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Investigation Workspace"
        description="DB-backed cases (Postgres). Every entity, note, and timeline event persists across sessions."
        icon={<Briefcase className="h-6 w-6" />}
      >
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="h-4 w-4" /> New Case</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create new case</DialogTitle>
              <DialogDescription>Persists to Postgres via /api/cases.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2"><Label>Title</Label><Input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} /></div>
              <div className="space-y-2"><Label>Description</Label><Textarea value={newDesc} onChange={(e) => setNewDesc(e.target.value)} /></div>
              <div className="space-y-2">
                <Label>Priority</Label>
                <div className="flex gap-2">
                  {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((p) => (
                    <button key={p} onClick={() => setNewPriority(p)}
                      className={`rounded-md px-3 py-1 text-xs ${newPriority === p ? "bg-neon-blue text-background" : "bg-white/5 text-muted-foreground"}`}>
                      {p.toLowerCase()}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={createCase} disabled={creating || !newTitle.trim()}>
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </PageHeader>

      {loading ? (
        <div className="flex items-center justify-center py-10 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>
      ) : cases.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">No cases yet — create one to start.</CardContent></Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[280px,1fr]">
          <Card>
            <CardHeader><CardTitle className="text-sm">Cases ({cases.length})</CardTitle></CardHeader>
            <CardContent className="space-y-1 p-2">
              {cases.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelected(c.id)}
                  className={`w-full rounded-md p-2 text-left text-sm transition-colors ${
                    selected === c.id ? "bg-neon-blue/15 ring-1 ring-neon-blue/30" : "hover:bg-white/5"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium line-clamp-1">{c.title}</span>
                    <ChevronRight className="h-3 w-3 text-muted-foreground" />
                  </div>
                  <div className="mt-1 flex gap-2 text-[10px] text-muted-foreground">
                    <Badge variant={c.priority === "CRITICAL" ? "destructive" : c.priority === "HIGH" ? "warning" : "default"} className="text-[9px]">{c.priority.toLowerCase()}</Badge>
                    <span>{c._count.entities} ents</span>
                    <span>{c._count.notes} notes</span>
                  </div>
                </button>
              ))}
            </CardContent>
          </Card>

          {detail ? (
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle>{detail.title}</CardTitle>
                    <CardDescription>{detail.description || "No description."}</CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="glass" onClick={exportJson}><FileText className="h-3.5 w-3.5" /> JSON</Button>
                    <Button size="sm" variant="glass" onClick={exportCsv}><FileText className="h-3.5 w-3.5" /> CSV</Button>
                    <Button size="sm" variant="ghost" onClick={() => deleteCase(detail.id)}><Trash2 className="h-3.5 w-3.5 text-red-400" /></Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <section>
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-medium">Entities ({detail.entities.length})</h3>
                  </div>
                  <div className="mb-3 flex flex-col gap-2 sm:flex-row">
                    <select value={entType} onChange={(e) => setEntType(e.target.value)}
                      className="rounded-md border border-white/10 bg-background/40 px-3 py-2 text-sm">
                      {["username", "email", "phone", "domain", "ip", "image", "url", "hash"].map((t) => <option key={t}>{t}</option>)}
                    </select>
                    <Input value={entValue} onChange={(e) => setEntValue(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && addEntityToCase()}
                      placeholder="value (email, ip, domain, …)" className="flex-1" />
                    <Button onClick={addEntityToCase} disabled={!entValue.trim()}><Plus className="h-4 w-4" /> Add</Button>
                  </div>
                  {detail.entities.length === 0 ? (
                    <div className="rounded-lg border border-white/5 bg-white/[0.02] p-4 text-sm text-muted-foreground">
                      No entities yet. Add one above or use any intel module's "Save to workspace" button.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {detail.entities.map((e) => {
                        const Icon = TYPE_ICONS[e.type] || ExternalLink;
                        return (
                          <motion.div key={e.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                            className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] p-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <Icon className="h-4 w-4 text-neon-blue shrink-0" />
                              <Badge variant="default" className="text-[9px]">{e.type}</Badge>
                              <span className="font-mono text-xs truncate">{e.value}</span>
                            </div>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground shrink-0">
                              <span>risk {e.riskScore}</span>
                              <button onClick={() => removeEntityFromCase(e.id)}><Trash2 className="h-3.5 w-3.5 text-red-400" /></button>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </section>

                <section>
                  <h3 className="mb-3 text-sm font-medium">Notes ({detail.notes.length})</h3>
                  <div className="mb-3 flex flex-col gap-2 sm:flex-row">
                    <Textarea value={noteBody} onChange={(e) => setNoteBody(e.target.value)} placeholder="Add a note…" rows={2} className="flex-1" />
                    <Button onClick={addNote} disabled={!noteBody.trim()}><Plus className="h-4 w-4" /></Button>
                  </div>
                  {detail.notes.length === 0 ? (
                    <div className="text-sm text-muted-foreground">No notes yet.</div>
                  ) : (
                    <div className="space-y-2">
                      {detail.notes.map((n) => (
                        <div key={n.id} className="rounded-lg border border-white/5 bg-white/[0.02] p-3 text-sm whitespace-pre-wrap">
                          <div className="mb-1 text-[10px] text-muted-foreground">{new Date(n.createdAt).toLocaleString()}</div>
                          {n.body}
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section>
                  <h3 className="mb-3 text-sm font-medium">Timeline ({detail.events.length})</h3>
                  {detail.events.length === 0 ? (
                    <div className="text-sm text-muted-foreground">No timeline events.</div>
                  ) : (
                    <ul className="space-y-1 text-xs">
                      {detail.events.map((ev: any) => (
                        <li key={ev.id} className="flex gap-3 border-b border-white/5 py-1.5">
                          <span className="font-mono text-muted-foreground">{new Date(ev.occurredAt).toLocaleString()}</span>
                          <span className="font-semibold text-neon-blue">{ev.label}</span>
                          {ev.detail && <span className="text-muted-foreground">{ev.detail}</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </CardContent>
            </Card>
          ) : (
            <Card><CardContent className="py-12 text-center text-muted-foreground">Select a case to view.</CardContent></Card>
          )}
        </div>
      )}
    </div>
  );
}
