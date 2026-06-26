"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Copy, ExternalLink, RefreshCw, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // Log to dev console with full stack
    // eslint-disable-next-line no-console
    console.error("[OSWAT module error]", error);
  }, [error]);

  function classify(): { code: string; user: string } {
    const m = (error?.message || "").toLowerCase();
    if (m.includes("fetch") || m.includes("network")) return { code: "api_unreachable", user: "API unreachable" };
    if (m.includes("timeout") || m.includes("abort")) return { code: "backend_timeout", user: "Backend timeout" };
    if (m.includes("401") || m.includes("403")) return { code: "invalid_api_key", user: "Invalid API key" };
    if (m.includes("429") || m.includes("rate")) return { code: "rate_limited", user: "Rate limit exceeded" };
    if (m.includes("undefined") || m.includes("null") || m.includes("schema")) return { code: "invalid_schema", user: "Invalid response schema" };
    return { code: "internal", user: "Internal module error" };
  }
  const { code, user } = classify();

  function copyDetails() {
    const payload = [
      `Code: ${code}`,
      `User-facing: ${user}`,
      `Message: ${error?.message || "(no message)"}`,
      `Digest: ${error?.digest || "(none)"}`,
      "",
      "Stack:",
      error?.stack || "(no stack)",
    ].join("\n");
    navigator.clipboard.writeText(payload).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-500/10 ring-1 ring-red-500/30">
            <AlertTriangle className="h-6 w-6 text-red-400" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-lg font-bold text-red-200">{user}</div>
            <div className="mt-0.5 text-xs uppercase tracking-wider text-red-400/80">
              Error code: <span className="font-mono">{code}</span>
              {error?.digest && (
                <>
                  {" · "}
                  digest <span className="font-mono">{error.digest}</span>
                </>
              )}
            </div>
            <p className="mt-3 text-sm text-foreground/80">
              The module surface crashed instead of rendering a result. The full
              error has been logged to the browser console. Try again, open the
              diagnostics page to see which upstream sources are healthy, or
              return to the command center.
            </p>

            {error?.message && (
              <pre className="mt-3 max-h-40 overflow-auto rounded-lg border border-white/5 bg-black/40 p-3 text-[11px] font-mono leading-relaxed text-red-200">
                {error.message}
              </pre>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={reset}>
                <RefreshCw className="h-4 w-4" /> Re-establish connection
              </Button>
              <Link href="/dashboard/diagnostics">
                <Button variant="glass">
                  <Stethoscope className="h-4 w-4" /> Run diagnostics
                </Button>
              </Link>
              <Link href="/dashboard">
                <Button variant="ghost">
                  <ExternalLink className="h-4 w-4" /> Command center
                </Button>
              </Link>
              <Button variant="ghost" onClick={copyDetails}>
                <Copy className="h-4 w-4" /> {copied ? "Copied" : "Copy diagnostics"}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4 text-xs text-muted-foreground">
        <div className="font-medium text-foreground mb-1">Common causes for this code</div>
        <ul className="list-disc pl-5 space-y-0.5">
          {code === "api_unreachable" && (
            <>
              <li>Your machine is offline or behind a captive portal.</li>
              <li>The upstream OSINT source is down (check /dashboard/diagnostics).</li>
              <li>A corporate firewall is blocking outbound HTTPS.</li>
            </>
          )}
          {code === "backend_timeout" && (
            <>
              <li>The upstream source is slow; try again or set a default country / smaller domain.</li>
              <li>crt.sh in particular sometimes takes &gt;15s during peaks.</li>
            </>
          )}
          {code === "invalid_api_key" && (
            <>
              <li>One of the optional provider keys (VirusTotal, AbuseIPDB, Hunter, …) is wrong or expired.</li>
              <li>Open <code className="bg-white/5 px-1 rounded">/dashboard/diagnostics</code> to see which key is rejected.</li>
            </>
          )}
          {code === "rate_limited" && (
            <>
              <li>You exceeded the free-tier quota of the upstream provider.</li>
              <li>Wait a few minutes and retry, or set a different key.</li>
            </>
          )}
          {code === "invalid_schema" && (
            <>
              <li>An upstream provider changed its response shape.</li>
              <li>Copy diagnostics and open an issue.</li>
            </>
          )}
          {code === "internal" && (
            <>
              <li>An uncaught exception inside the module's render or fetch logic.</li>
              <li>Stack trace is in your browser DevTools console.</li>
            </>
          )}
        </ul>
      </div>
    </div>
  );
}
