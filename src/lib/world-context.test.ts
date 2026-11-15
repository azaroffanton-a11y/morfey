import { describe, it, expect } from "vitest";
import { buildWorldContext, mergeStory } from "./world-context";
import { createSeed } from "./seed";
import { COOLDOWN_MS } from "./cooldown";
import type { GeneratedStory } from "./story.functions";
const standalone: GeneratedStory = { title: "Маяк", summary: "Новая земля", genre: "adventure", mood: "wonder", art: "sea", scenes: [], returningCharacterIds: [], newCharacters: [], location: { name: "Архипелаг Спящих Маяков", description: "Острова маяков" }, usedArtifactIds: [], newArtifact: null, openThread: "" };
describe("Cloud world rules", () => {
  it("passes every historic story and memory thread to generation", () => {
    const world = createSeed();
    world.memory.push({ storyId: "s1", note: "Вернуться за потерянным ключом" });
    const context = buildWorldContext(world);
    expect(context.stories.map((s) => s.id)).toEqual(world.stories.map((s) => s.id));
    expect(context.openThreads).toContain("Вернуться за потерянным ключом");
    expect(context.artifacts.find((a) => a.id === "meteor")?.timesUsed).toBe(0);
  });
  it("temporarily passes zero hours to the server lock", () => {
    expect(COOLDOWN_MS).toBe(0);
  });
  it("never connects a new destination merely to the previous story", () => {
    const world = createSeed();
    const next = mergeStory(world, standalone).next;
    expect(next.locations.at(-1)?.links).toEqual([]);
    expect(next.locations.slice(0, -1)).toEqual(world.locations);
  });
  it("adds reciprocal connections only to explicitly identified known destinations", () => {
    const world = createSeed();
    const known = world.locations[0];
    if (!known) throw new Error("Missing test location");
    const next = mergeStory(world, { ...standalone, linkedLocationIds: [known.id, known.id] }).next;
    const added = next.locations.at(-1);
    expect(added?.links).toEqual([known.id]);
    expect(next.locations.find((l) => l.id === known.id)?.links).toContain(added?.id);
    expect(next.locations.filter((l) => l.id !== known.id && l.id !== added?.id)).toEqual(world.locations.filter((l) => l.id !== known.id));
  });
});