import { useSyncExternalStore } from "react";
import { createSeed } from "./seed";
import type { UniverseState } from "./types";

const KEY = "story-universe-v1";
let state: UniverseState | null = null;
const listeners = new Set<() => void>();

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

const serverSnapshot = createSeed();

export function getState() {
  return load();
}

export function setState(updater: (s: UniverseState) => UniverseState) {
  state = updater(load());
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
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
    () => serverSnapshot,
  );
}
