"use client";

import { useEffect, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  type Node,
  type Edge,
} from "reactflow";
import "reactflow/dist/style.css";
import { getWorkspace } from "@/lib/workspace-store";
import type { Entity } from "@/lib/intel/analyzer";

const TYPE_COLOR: Record<string, string> = {
  username: "#00d4ff",
  email: "#a855f7",
  domain: "#f59e0b",
  phone: "#ec4899",
  ip: "#ef4444",
  image: "#10b981",
  hash: "#94a3b8",
  url: "#7c3aed",
};

function nodeStyle(color: string, primary = false) {
  return {
    background: `linear-gradient(135deg, ${color}25, ${color}10)`,
    border: `1px solid ${color}`,
    color: "#fff",
    borderRadius: 12,
    padding: primary ? "14px 20px" : "8px 14px",
    fontSize: primary ? 13 : 11,
    fontWeight: primary ? 700 : 500,
    boxShadow: `0 0 14px ${color}40`,
    maxWidth: 260,
  };
}

function buildGraph(entities: Entity[]): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  if (entities.length === 0) return { nodes, edges };

  // Place entities on concentric rings by type
  const types = Array.from(new Set(entities.map((e) => e.type)));
  const centerX = 480, centerY = 320;

  // Center hub: Investigation root
  nodes.push({
    id: "investigation",
    position: { x: centerX, y: centerY },
    data: { label: `🎯 Investigation (${entities.length} entities)` },
    style: nodeStyle("#00d4ff", true),
  });

  types.forEach((type, ti) => {
    const items = entities.filter((e) => e.type === type);
    const ringR = 220 + ti * 30;
    const baseAngle = (ti / types.length) * Math.PI * 2;
    items.forEach((e, i) => {
      const a = baseAngle + (i / items.length) * Math.PI * 0.9 - Math.PI / 4;
      const x = centerX + Math.cos(a) * ringR;
      const y = centerY + Math.sin(a) * ringR;
      const id = `${type}-${i}-${e.value.slice(0, 10)}`;
      const color = TYPE_COLOR[type] || "#94a3b8";
      const label = `${typeIcon(type)} ${truncate(e.value, 26)}`;
      nodes.push({ id, position: { x, y }, data: { label }, style: nodeStyle(color) });
      edges.push({
        id: `investigation-${id}`,
        source: "investigation",
        target: id,
        animated: true,
        style: { stroke: color, strokeWidth: 1.2, opacity: 0.6 },
      });
    });
  });

  // Cross-link emails to their domain entities
  const domains = entities.filter((e) => e.type === "domain");
  const emails = entities.filter((e) => e.type === "email");
  emails.forEach((em, ei) => {
    const emId = `email-${ei}-${em.value.slice(0, 10)}`;
    const emDomain = em.value.split("@")[1];
    domains.forEach((d, di) => {
      if (d.value === emDomain) {
        const dId = `domain-${di}-${d.value.slice(0, 10)}`;
        edges.push({
          id: `link-${emId}-${dId}`,
          source: emId,
          target: dId,
          label: "domain match",
          animated: true,
          style: { stroke: "#a855f7", strokeWidth: 1.5 },
          labelStyle: { fill: "#94a3b8", fontSize: 9 },
          labelBgStyle: { fill: "rgba(15,23,42,0.8)" },
        });
      }
    });
  });

  return { nodes, edges };
}

function typeIcon(type: string): string {
  return ({
    username: "👤", email: "✉️", domain: "🌐", phone: "📞",
    ip: "📡", image: "🖼️", hash: "#️⃣", url: "🔗",
  } as Record<string, string>)[type] || "•";
}

function truncate(s: string, n: number) {
  return s.length > n ? s.slice(0, n) + "…" : s;
}

export default function RelationshipGraph() {
  const [entities, setEntities] = useState<Entity[]>([]);

  useEffect(() => {
    setEntities(getWorkspace().entities);
    const handler = () => setEntities(getWorkspace().entities);
    window.addEventListener("oswat:workspace-update", handler);
    return () => window.removeEventListener("oswat:workspace-update", handler);
  }, []);

  const { nodes, edges } = buildGraph(entities);

  if (entities.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
        <div className="text-sm text-muted-foreground">
          Your relationship graph is empty.
        </div>
        <div className="max-w-md text-xs text-muted-foreground/80">
          Run any intel module (Username, Email, Domain, …) and click "Save to workspace".
          The graph is built dynamically from your collected evidence — there are no demo nodes.
        </div>
      </div>
    );
  }

  return (
    <ReactFlow
      defaultNodes={nodes}
      defaultEdges={edges}
      fitView
      proOptions={{ hideAttribution: true }}
    >
      <Background color="#1e293b" gap={24} />
      <Controls className="!bg-card !border-white/10" />
      <MiniMap
        nodeColor={(n) => (n.style?.borderColor as string) || "#00d4ff"}
        maskColor="rgba(15,23,42,0.6)"
        className="!bg-card !border !border-white/10"
      />
    </ReactFlow>
  );
}
