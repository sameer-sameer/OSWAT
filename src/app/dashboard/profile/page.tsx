"use client";

import { useEffect, useState } from "react";
import {
  UserCircle,
  Mail,
  Briefcase,
  Save,
  Shield,
  Activity,
  Target,
  Search,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/components/ui/use-toast";
import { getWorkspace } from "@/lib/workspace-store";

const PROFILE_KEY = "oswat:profile:v1";

interface Profile {
  fullName: string;
  username: string;
  email: string;
  organization: string;
  bio: string;
}

const DEFAULT_PROFILE: Profile = {
  fullName: "",
  username: "",
  email: "",
  organization: "",
  bio: "",
};

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [stats, setStats] = useState({ entities: 0, searches: 0, types: 0 });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (raw) setProfile(JSON.parse(raw));
    } catch {}
    const w = getWorkspace();
    setStats({
      entities: w.entities.length,
      searches: w.searches.length,
      types: new Set(w.entities.map((e) => e.type)).size,
    });
  }, []);

  function save(e: React.FormEvent) {
    e.preventDefault();
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    toast({ title: "Profile saved", description: "Stored locally." });
  }

  const initials = (profile.fullName || profile.username || "OP")
    .split(/\s+/)
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operator Profile"
        description="Your identity and OSINT activity in this session."
        icon={<UserCircle className="h-6 w-6" />}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Identity</CardTitle>
            <CardDescription>Stored locally in your browser</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center text-center">
            <Avatar className="h-24 w-24">
              <AvatarFallback className="text-2xl">{initials}</AvatarFallback>
            </Avatar>
            <div className="mt-4 text-xl font-bold">{profile.fullName || "—"}</div>
            <div className="text-sm text-neon-blue">@{profile.username || "anonymous"}</div>
            {profile.organization && (
              <Badge variant="purple" className="mt-2">{profile.organization}</Badge>
            )}

            <div className="mt-6 w-full space-y-3 text-left">
              <Stat icon={Target} label="Entities saved" value={String(stats.entities)} />
              <Stat icon={Activity} label="Searches run" value={String(stats.searches)} />
              <Stat icon={Search} label="Entity types" value={String(stats.types)} />
              <Stat icon={Shield} label="Workspace storage" value="Local-only" />
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Edit Profile</CardTitle>
            <CardDescription>Persisted to this browser only</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={save} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Full name</Label>
                  <Input value={profile.fullName} onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Username</Label>
                  <Input value={profile.username} onChange={(e) => setProfile({ ...profile, username: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input className="pl-10" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Organization</Label>
                  <div className="relative">
                    <Briefcase className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input className="pl-10" value={profile.organization} onChange={(e) => setProfile({ ...profile, organization: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Bio</Label>
                <Textarea
                  value={profile.bio}
                  onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="submit"><Save className="h-4 w-4" /> Save</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] p-2">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-neon-blue" />
        <span className="text-sm text-muted-foreground">{label}</span>
      </div>
      <span className="text-sm font-bold">{value}</span>
    </div>
  );
}
