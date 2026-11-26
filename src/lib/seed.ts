import type { UniverseState } from "./types";

// Neutral presentation default before the account's Cloud data arrives.
export function createSeed(): UniverseState {
  return {
    child: { name: "", age: 7, character: "", hobbies: "", favorites: "" },
    voice: { status: "none" },
    stories: [],
    lastGeneratedAt: null,
    job: null,
  };
}
