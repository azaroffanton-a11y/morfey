import { generateStory } from "./story.functions";
import { getState, setState, replaceUniverse } from "./store";
import { loadUniverse } from "./universe.functions";
export { buildWorldContext, mergeStory } from "./world-context";

export async function createStory(call: () => Promise<{ storyId: string }> = generateStory, refresh: () => Promise<import("./types").UniverseState | null> = loadUniverse): Promise<string> {
  if (getState().job?.status === "running") throw new Error("Сказка уже создаётся");
  setState((s) => ({ ...s, job: { id: "pending", status: "running", startedAt: new Date().toISOString() } }));
  try {
    const { storyId } = await call();
    const world = await refresh();
    if (world) replaceUniverse(world);
    return storyId;
  } catch (error) {
    try { const world = await refresh(); if (world) replaceUniverse(world); } catch { /* Keep local error visible. */ }
    setState((s) => ({ ...s, job: { id: "error", status: "error", startedAt: new Date().toISOString() } }));
    throw error;
  }
}
