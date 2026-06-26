"use client";

import type { Entity } from "@/lib/intel/analyzer";

// Tiny client-side store for the user's real OSINT evidence collected this session.
// Persisted to localStorage so investigations survive refreshes.

const KEY = "oswat:workspace:v1";

interface WorkspaceState {
  entities: Entity[];
  searches: { module: string; query: string; at: string }[];
}

function read(): WorkspaceState {
  if (typeof window === "undefined") return { entities: [], searches: [] };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { entities: [], searches: [] };
    return JSON.parse(raw);
  } catch {
    return { entities: [], searches: [] };
  }
}

function write(state: WorkspaceState) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(state));
  window.dispatchEvent(new CustomEvent("oswat:workspace-update"));
}

export function getWorkspace(): WorkspaceState {
  return read();
}

export function addEntity(entity: Omit<Entity, "addedAt">) {
  const state = read();
  // De-dupe by type+value
  if (
    state.entities.some(
      (e) => e.type === entity.type && e.value === entity.value
    )
  ) {
    return;
  }
  state.entities.push({ ...entity, addedAt: new Date().toISOString() });
  write(state);
}

export function removeEntity(value: string) {
  const state = read();
  state.entities = state.entities.filter((e) => e.value !== value);
  write(state);
}

export function updateEntity(value: string, patch: Partial<Entity>) {
  const state = read();
  state.entities = state.entities.map((e) =>
    e.value === value ? { ...e, ...patch } : e
  );
  write(state);
}

export function addTagToEntity(value: string, tag: string) {
  const state = read();
  state.entities = state.entities.map((e) => {
    if (e.value !== value) return e;
    const tags = new Set([...(e.tags || []), tag.trim()].filter(Boolean));
    return { ...e, tags: Array.from(tags) };
  });
  write(state);
}

export function removeTagFromEntity(value: string, tag: string) {
  const state = read();
  state.entities = state.entities.map((e) =>
    e.value === value ? { ...e, tags: (e.tags || []).filter((t) => t !== tag) } : e
  );
  write(state);
}

export function setEntityNotes(value: string, notes: string) {
  updateEntity(value, { notes });
}

export function recordSearch(module: string, query: string) {
  const state = read();
  state.searches.unshift({ module, query, at: new Date().toISOString() });
  state.searches = state.searches.slice(0, 100);
  write(state);
}

export function clearWorkspace() {
  write({ entities: [], searches: [] });
}

export function useWorkspaceVersion(): number {
  if (typeof window === "undefined") return 0;
  // Bump a counter on update.
  return 0;
}
