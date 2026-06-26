import Link from "next/link";
import { ShieldOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen items-center justify-center px-4">
      <div className="pointer-events-none absolute inset-0 grid-bg opacity-30" />
      <div className="relative z-10 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-xl bg-neon-blue/10 ring-1 ring-neon-blue/30">
          <ShieldOff className="h-8 w-8 text-neon-blue" />
        </div>
        <div className="mt-4 text-6xl font-bold gradient-text">404</div>
        <p className="mt-2 text-lg">Asset not found in the network.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          The page you're looking for has been moved or never existed.
        </p>
        <Link href="/dashboard" className="mt-6 inline-block">
          <Button size="lg">Return to Command Center</Button>
        </Link>
      </div>
    </div>
  );
}
