import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: "OSWAT — Open Source Web Analysis & Threat Intelligence Platform",
  description:
    "OSWAT is an elite cyber intelligence platform for OSINT investigations, threat hunting and security analytics.",
  keywords: [
    "OSINT",
    "Threat Intelligence",
    "Cybersecurity",
    "Investigation",
    "OSWAT",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      {/*
        suppressHydrationWarning on <body> is the official Next.js / React
        recommendation for tolerating browser-extension-injected attributes
        (Grammarly, LastPass, ColorZilla, etc.) that mutate <body> before
        React hydrates. It scopes the suppression to this element only —
        children still receive normal hydration checks.
      */}
      <body className="font-sans antialiased" suppressHydrationWarning>
        <Providers>
          {children}
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
