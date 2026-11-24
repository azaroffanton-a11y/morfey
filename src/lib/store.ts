import { useSyncExternalStore } from "react";
import { createSeed } from "./seed";
import type { UniverseState } from "./types";

const KEY = "story-universe-v1";
let state: UniverseState | null = null;
const listeners = new Set<() => void>();
let cloudOwner: string | null = null;

function load(): UniverseState {
  if (state) return state;
  if (typeof window === "undefined") return (state = createSeed());
  try {
    const raw = localStorage.getItem(KEY);
    state = raw ? (JSON.parse(raw) as UniverseState) : createSeed();
  } catch {
    state = createSeed();
  }
  return state;
}

export function replaceUniverse(next: UniverseState) {
  state = next;
  listeners.forEach((l) => l());
}

export function setCloudOwner(owner: string | null) {
  if (cloudOwner === owner) return;
  cloudOwner = owner;
  replaceUniverse(createSeed());
}

export function legacyUniverse(owner: string): UniverseState | null {
  const claimed = localStorage.getItem(`${KEY}-owner`);
  if (claimed !== owner) return null;
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function markLegacyImported(owner: string) {
  localStorage.setItem(`${KEY}-owner`, owner);
}

export function getState() {
  return load();
}

export function setState(updater: (s: UniverseState) => UniverseState) {
  state = updater(load());
  try {
    if (!cloudOwner) localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full */
  }
  listeners.forEach((l) => l());
}

export function resetUniverse() {
  setState(() => createSeed());
}

export function useUniverse(): UniverseState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => load(),
    () => load(),
  );
}
