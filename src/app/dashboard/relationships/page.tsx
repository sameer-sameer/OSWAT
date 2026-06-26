"use client";

import dynamic from "next/dynamic";
import { Network } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const RelationshipGraph = dynamic(() => import("@/components/dashboard/relationship-graph"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[600px] items-center justify-center text-muted-foreground">
      Building graph…
    </div>
  ),
});

export default function RelationshipsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Relationship Mapping"
        description="Live React Flow graph built from your workspace entities — no hardcoded demo data."
        icon={<Network className="h-6 w-6" />}
        badge="DYNAMIC"
      />

      <Card>
        <CardHeader>
          <CardTitle>Entity Graph</CardTitle>
          <CardDescription>
            Drag nodes to reorganize. Cross-links (e.g. email→domain) are auto-detected from saved entities.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[640px] overflow-hidden rounded-xl border border-white/5 bg-black/30">
            <RelationshipGraph />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
