"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  Shield,
  Target,
  Network,
  Brain,
  Globe,
  Lock,
  Zap,
  Eye,
  ChevronRight,
  Github,
  Activity,
  Search,
  Database,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ClientYear } from "@/components/client-year";

const features = [
  {
    icon: Search,
    title: "Username Intelligence",
    desc: "Scan 20+ platforms to surface every digital footprint linked to a single handle.",
  },
  {
    icon: Globe,
    title: "Domain Recon",
    desc: "WHOIS, DNS, SSL, technology fingerprinting and subdomain enumeration in one place.",
  },
  {
    icon: Network,
    title: "Relationship Mapping",
    desc: "Visualize entity relationships with an interactive React Flow graph and AI hints.",
  },
  {
    icon: Brain,
    title: "AI Investigation Assistant",
    desc: "Local rule-based intelligence engine to summarize evidence and surface IOCs.",
  },
  {
    icon: Activity,
    title: "Live Threat Dashboard",
    desc: "Global threat heatmap, MITRE-aligned kill-chain timeline and trend analytics.",
  },
  {
    icon: Database,
    title: "Investigation Workspace",
    desc: "Persistent case management with entity tracking, tagging and PDF export.",
  },
];

const stats = [
  { label: "OSINT Sources", value: "120+" },
  { label: "Threat Indicators", value: "10K+" },
  { label: "Free Modules", value: "15" },
  { label: "Avg. Recon Speed", value: "<2s" },
];

export default function LandingPage() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Animated grid background */}
      <div className="pointer-events-none absolute inset-0 grid-bg opacity-30" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-background/60 to-background" />

      {/* Nav */}
      <header className="relative z-20 mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-neon-blue/20 neon-border">
            <Shield className="h-5 w-5 text-neon-blue" />
          </div>
          <div>
            <div className="text-lg font-bold tracking-tight">OSWAT</div>
            <div className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
              Open Source Web Analysis & Threat Intelligence Platform
            </div>
          </div>
        </div>
        <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
          <a href="#features" className="hover:text-foreground">Features</a>
          <a href="#stack" className="hover:text-foreground">Tech Stack</a>
          <a href="#modules" className="hover:text-foreground">Modules</a>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/login">
            <Button variant="ghost" size="sm">Sign in</Button>
          </Link>
          <Link href="/register">
            <Button size="sm">
              Launch Platform <ChevronRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="relative z-10 mx-auto max-w-7xl px-6 pt-12 pb-24 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mx-auto flex max-w-4xl flex-col items-center"
        >
          <Badge variant="default" className="mb-6">
            <Zap className="mr-1 h-3 w-3" />
            Elite Cyber Intelligence Platform · 100% Free & Open Source
          </Badge>

          <h1 className="text-balance text-5xl font-bold tracking-tight md:text-7xl">
            Investigate <span className="gradient-text">anything</span>
            <br />
            on the open web.
          </h1>
          <p className="mt-6 max-w-2xl text-balance text-lg text-muted-foreground">
            OSWAT — the Open Source Web Analysis &amp; Threat Intelligence Platform — is a self-hosted OSINT command center.
            Map digital footprints, enrich indicators, and generate court-grade
            reports — all from a single neon-lit dashboard.
          </p>

          <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row">
            <Link href="/register">
              <Button size="xl" className="group">
                <Target className="h-5 w-5" />
                Start Investigating
                <ChevronRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button variant="glass" size="xl">
                <Eye className="h-5 w-5" />
                Explore the Dashboard
              </Button>
            </Link>
          </div>

          {/* Stats */}
          <div className="mt-16 grid w-full grid-cols-2 gap-4 md:grid-cols-4">
            {stats.map((s) => (
              <div
                key={s.label}
                className="glass rounded-xl p-5 text-center"
              >
                <div className="text-3xl font-bold gradient-text">{s.value}</div>
                <div className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">
                  {s.label}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* Features */}
      <section id="features" className="relative z-10 mx-auto max-w-7xl px-6 py-20">
        <div className="text-center">
          <Badge variant="purple" className="mb-3">Capabilities</Badge>
          <h2 className="text-4xl font-bold tracking-tight">15 Modules. One Mission.</h2>
          <p className="mt-3 text-muted-foreground">
            Every tool you need for end-to-end open-source intelligence.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              viewport={{ once: true }}
              className="glass group rounded-xl p-6 transition-all hover:border-neon-blue/40"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-neon-blue/10 ring-1 ring-neon-blue/20 transition-all group-hover:bg-neon-blue/20">
                <f.icon className="h-6 w-6 text-neon-blue" />
              </div>
              <h3 className="text-lg font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Stack */}
      <section id="stack" className="relative z-10 mx-auto max-w-7xl px-6 py-20">
        <div className="glass rounded-2xl p-10">
          <div className="grid items-center gap-10 md:grid-cols-2">
            <div>
              <Badge variant="success" className="mb-3">Free Forever</Badge>
              <h2 className="text-3xl font-bold">Built on a 100% free stack.</h2>
              <p className="mt-3 text-muted-foreground">
                No paid APIs. No premium plans. Run it locally, host it on Vercel's
                free tier, and pair it with a free Supabase database.
              </p>
              <ul className="mt-6 space-y-2 text-sm">
                {[
                  "Next.js 15 + TypeScript + Tailwind",
                  "Prisma + PostgreSQL (Supabase Free)",
                  "React Query, Framer Motion, React Flow",
                  "Recharts, Leaflet, jsPDF",
                  "Local rule-based AI engine",
                ].map((s) => (
                  <li key={s} className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-neon-blue" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="relative">
              <div className="scan-effect rounded-xl border border-neon-blue/30 bg-black/60 p-6 font-mono text-xs leading-relaxed">
                <div className="text-neon-blue">$ npm install</div>
                <div className="text-muted-foreground">added 482 packages, audited 483 packages in 18s</div>
                <div className="mt-2 text-neon-blue">$ npx prisma db push</div>
                <div className="text-muted-foreground">Your database is now in sync with your schema.</div>
                <div className="mt-2 text-neon-blue">$ npm run dev</div>
                <div className="text-muted-foreground">
                  ✓ Ready in 2.1s
                  <br />- Local:   http://localhost:3000
                  <br />- OSWAT:   <span className="text-green-400">ONLINE</span>
                  <br />- Brand:   Open Source Web Analysis &amp; Threat Intelligence Platform
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative z-10 mx-auto max-w-4xl px-6 py-24 text-center">
        <h2 className="text-4xl font-bold">Ready to go dark?</h2>
        <p className="mt-3 text-muted-foreground">
          Spin up your own private cyber intelligence command center in under a minute.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/register">
            <Button size="xl">
              Create Free Account
            </Button>
          </Link>
          <a
            href="https://github.com"
            target="_blank"
            rel="noreferrer"
          >
            <Button size="xl" variant="glass">
              <Github className="h-5 w-5" />
              View on GitHub
            </Button>
          </a>
        </div>
      </section>

      <footer className="relative z-10 border-t border-white/5 py-8 text-center text-xs text-muted-foreground">
        OSWAT © <ClientYear /> · Engineered for open-source intelligence operations.
      </footer>
    </div>
  );
}
