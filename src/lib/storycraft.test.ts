import { describe, expect, it } from "vitest";
import { freshUniverse, parseProse, personalization, validateContinuity } from "./storycraft";
import { createSeed } from "./seed";

const prose = (words: number, scenes: number) => "# Сказка\n" + Array.from({ length: scenes }, (_, i) => `## Часть ${i + 1}\n${Array(Math.floor(words / scenes) + (i < words % scenes ? 1 : 0)).fill("сказка").join(" ")}`).join("\n");
describe("Personal story rules", () => {
  it("accepts exactly 1000–1200 words and 6–8 scenes", () => {
    expect(parseProse(prose(1000, 6)).scenes).toHaveLength(6);
    expect(parseProse(prose(1200, 8)).scenes).toHaveLength(8);
    expect(() => parseProse(prose(999, 7))).toThrow();
    expect(() => parseProse(prose(1201, 7))).toThrow();
    expect(() => parseProse(prose(1100, 5))).toThrow();
    expect(() => parseProse(prose(1100, 9))).toThrow();
  });
  it("preserves child and voice, removes the entire world and cooldown", () => {
    const old = createSeed();
    const next = freshUniverse(old);
    expect(next.child).toEqual(old.child);
    expect(next.voice).toEqual(old.voice);
    for (const key of ["stories", "characters", "locations", "artifacts", "memory"] as const) expect(next[key]).toEqual([]);
    expect(next.lastGeneratedAt).toBeNull();
    expect(next.job).toBeNull();
  });
  it("passes character, hobbies and favorite toys and events unchanged", () => {
    expect(personalization({ name: "Антон", age: 6, character: "настойчивый", hobbies: "динозавры", favorites: "плюшевый лис, поездка на море" })).toEqual({ name: "Антон", age: 6, character: "настойчивый", hobbies: "динозавры", favorites: "плюшевый лис, поездка на море" });
  });
  it("allows a standalone story without old characters or artifacts", () => {
    expect(() => validateContinuity(createSeed(), { returningCharacterIds: [], usedArtifactIds: [], location: {}, newCharacters: [] }, "Новое приключение")).not.toThrow();
  });
  it("rejects invented canonical links", () => {
    expect(() => validateContinuity(createSeed(), { returningCharacterIds: ["unknown"], usedArtifactIds: [], location: {}, newCharacters: [] }, "Сказка")).toThrow();
  });
});