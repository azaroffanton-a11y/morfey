import { describe, it, expect } from "vitest";
import { buildWorldContext } from "./world-context";
import { createSeed } from "./seed";
import { COOLDOWN_MS } from "./cooldown";
describe("Cloud world rules", () => {
  it("passes every historic story and memory thread to generation", () => {
    const world = createSeed();
    world.memory.push({ storyId: "s1", note: "Вернуться за потерянным ключом" });
    const context = buildWorldContext(world);
    expect(context.stories.map((s) => s.id)).toEqual(world.stories.map((s) => s.id));
    expect(context.openThreads).toContain("Вернуться за потерянным ключом");
    expect(context.artifacts.find((a) => a.id === "meteor")?.timesUsed).toBe(0);
  });
  it("uses exactly eighteen hours for the server lock", () => {
    expect(COOLDOWN_MS).toBe(64800000);
  });
});