"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Search,
  Mail,
  Phone,
  Globe,
  Image as ImageIcon,
  Activity,
  Briefcase,
  Network,
  Brain,
  FileText,
  Settings,
  UserCircle,
  Shield,
  LogOut,
  Stethoscope,
  ServerCog,
  Hash,
  Wallet,
  Link2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

const nav = [
  { name: "Command Center", href: "/dashboard", icon: LayoutDashboard },
  {
    label: "Intelligence Modules",
    items: [
      { name: "Username", href: "/dashboard/username", icon: Search },
      { name: "Email", href: "/dashboard/email", icon: Mail },
      { name: "Phone", href: "/dashboard/phone", icon: Phone },
      { name: "Domain", href: "/dashboard/domain", icon: Globe },
      { name: "Image Metadata", href: "/dashboard/image", icon: ImageIcon },
      { name: "IP Address", href: "/dashboard/ip", icon: ServerCog },
      { name: "File Hash", href: "/dashboard/hash", icon: Hash },
      { name: "UPI", href: "/dashboard/upi", icon: Wallet },
      { name: "URL", href: "/dashboard/url", icon: Link2 },
    ],
  },
  {
    label: "Threat Operations",
    items: [
      { name: "Threat Intel", href: "/dashboard/threats", icon: Activity, badge: "LIVE" },
      { name: "Workspace", href: "/dashboard/workspace", icon: Briefcase },
      { name: "Relationships", href: "/dashboard/relationships", icon: Network },
      { name: "AI Assistant", href: "/dashboard/assistant", icon: Brain, badge: "BETA" },
    ],
  },
  {
    label: "Output",
    items: [
      { name: "Reports", href: "/dashboard/reports", icon: FileText },
    ],
  },
  {
    label: "System",
    items: [
      { name: "Diagnostics", href: "/dashboard/diagnostics", icon: Stethoscope },
    ],
  },
  {
    label: "Account",
    items: [
      { name: "Profile", href: "/dashboard/profile", icon: UserCircle },
      { name: "Settings", href: "/dashboard/settings", icon: Settings },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden h-screen w-64 shrink-0 flex-col border-r border-white/5 bg-card/30 backdrop-blur-xl lg:flex">
      <div className="flex items-center gap-3 px-6 py-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-neon-blue/20 neon-border animate-pulse-glow">
          <Shield className="h-5 w-5 text-neon-blue" />
        </div>
        <div>
          <div className="text-base font-bold tracking-tight">OSWAT</div>
          <div className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
            Command Center
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto scrollbar-thin px-3 py-4">
        {nav.map((section: any, i) => {
          if (section.href) {
            const Icon = section.icon;
            const active = pathname === section.href;
            return (
              <Link
                key={section.href}
                href={section.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-all",
                  active
                    ? "bg-neon-blue/15 text-neon-blue ring-1 ring-neon-blue/30"
                    : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4" />
                {section.name}
              </Link>
            );
          }

          return (
            <div key={i}>
              <div className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground/60">
                {section.label}
              </div>
              <div className="space-y-1">
                {section.items.map((item: any) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm transition-all",
                        active
                          ? "bg-neon-blue/15 text-neon-blue ring-1 ring-neon-blue/30"
                          : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
                      )}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="h-4 w-4" />
                        {item.name}
                      </span>
                      {item.badge && (
                        <Badge
                          variant={item.badge === "LIVE" ? "destructive" : "purple"}
                          className="text-[9px]"
                        >
                          {item.badge}
                        </Badge>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-white/5 p-4">
        <button
          onClick={async () => {
            await fetch("/api/auth/logout", { method: "POST" });
            window.location.href = "/";
          }}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-red-500/10 hover:text-red-400 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
