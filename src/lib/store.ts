import { useSyncExternalStore } from "react";
import { createSeed } from "./seed";
import type { UniverseState } from "./types";

// A presentation cache of the account's Cloud state; nothing is kept in the browser.
let state: UniverseState | null = null;
const listeners = new Set<() => void>();
let cloudOwner: string | null = null;

function load(): UniverseState {
  return (state ??= createSeed());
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
