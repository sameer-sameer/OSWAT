"use client";

import { useState } from "react";
import { Settings, Bell, Palette, Database, KeyRound, Save } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/use-toast";

export default function SettingsPage() {
  const [notifs, setNotifs] = useState(true);
  const [autoSave, setAutoSave] = useState(true);
  const [hcAccess, setHcAccess] = useState(false);
  const [telemetry, setTelemetry] = useState(false);
  const [theme] = useState("dark");
  const [defaultModule, setDefaultModule] = useState("dashboard");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Configure your OSWAT workspace preferences."
        icon={<Settings className="h-6 w-6" />}
      />

      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="appearance">Appearance</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="privacy">Privacy</TabsTrigger>
          <TabsTrigger value="data">Data</TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <Card>
            <CardHeader>
              <CardTitle>General</CardTitle>
              <CardDescription>Workspace-level preferences.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Row label="Default landing module" desc="Shown after login">
                <select
                  value={defaultModule}
                  onChange={(e) => setDefaultModule(e.target.value)}
                  className="rounded-md border border-white/10 bg-background/40 px-3 py-1 text-sm"
                >
                  <option value="dashboard">Command Center</option>
                  <option value="threats">Threat Intel</option>
                  <option value="workspace">Workspace</option>
                </select>
              </Row>
              <Row label="Auto-save investigations" desc="Persist your work as you edit">
                <Switch checked={autoSave} onCheckedChange={setAutoSave} />
              </Row>
              <Row label="Quick search on Cmd+K" desc="Enable global search shortcut">
                <Switch defaultChecked />
              </Row>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="appearance">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-neon-blue" /> Appearance
              </CardTitle>
              <CardDescription>The UI is permanently dark for elite ops feels.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Row label="Theme" desc="Neon cyber dark">
                <div className="rounded-md bg-neon-blue/20 px-3 py-1 text-xs text-neon-blue">{theme}</div>
              </Row>
              <Row label="High contrast" desc="Boost contrast for outdoor / low light">
                <Switch checked={hcAccess} onCheckedChange={setHcAccess} />
              </Row>
              <Row label="Animated grid background" desc="Subtle motion on landing">
                <Switch defaultChecked />
              </Row>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-neon-blue" /> Notifications
              </CardTitle>
              <CardDescription>Choose what reaches you.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Row label="In-app notifications" desc="Toasts and alerts">
                <Switch checked={notifs} onCheckedChange={setNotifs} />
              </Row>
              <Row label="Critical threat alerts" desc="Urgent global threat feed pushes">
                <Switch defaultChecked />
              </Row>
              <Row label="Weekly digest" desc="Top investigations and findings">
                <Switch />
              </Row>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="privacy">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-neon-blue" /> Privacy
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Row label="Anonymized telemetry" desc="Help improve OSWAT (off by default)">
                <Switch checked={telemetry} onCheckedChange={setTelemetry} />
              </Row>
              <Row label="Search history" desc="Saved locally to this account">
                <Switch defaultChecked />
              </Row>
              <Row label="Strip image GPS by default" desc="Prevent accidental leaks">
                <Switch defaultChecked />
              </Row>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="data">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-4 w-4 text-neon-blue" /> Data & Storage
              </CardTitle>
              <CardDescription>Backed by PostgreSQL · Supabase Free.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Row label="Database URL" desc="Read-only">
                <Input
                  value="postgresql://••••@supabase.co/postgres"
                  readOnly
                  className="max-w-xs font-mono text-xs"
                />
              </Row>
              <Row label="Export workspace" desc="Download a JSON snapshot">
                <Button size="sm" variant="glass">Download .json</Button>
              </Row>
              <Row label="Reset local cache" desc="Clear browser-stored state">
                <Button size="sm" variant="destructive">Clear cache</Button>
              </Row>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="flex justify-end">
        <Button onClick={() => toast({ title: "Preferences saved", description: "Your settings have been applied." })}>
          <Save className="h-4 w-4" /> Save Changes
        </Button>
      </div>
    </div>
  );
}

function Row({ label, desc, children }: { label: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-white/5 bg-white/[0.02] p-3">
      <div>
        <div className="text-sm font-medium">{label}</div>
        {desc && <div className="text-xs text-muted-foreground">{desc}</div>}
      </div>
      <div>{children}</div>
    </div>
  );
}
