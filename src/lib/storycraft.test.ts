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
  it("passes optional confirmed habits, dreams, comfort and difficulties without inventing photo facts", () => {
    const child = { name: "Антон", age: 6, character: "любопытный", hobbies: "космос", favorites: "сейф", dream: "увидеть кита", habits: "строит штабы из подушек", comfort: "плюшевый заяц", growth: "стесняется знакомиться", photo: "data:image/jpeg;base64,example" };
    const profile = personalization(child);
    expect(profile.dream).toBe("увидеть кита");
    expect(profile.habits).toBe("строит штабы из подушек");
    expect(profile.comfort).toBe("плюшевый заяц");
    expect(profile.growth).toBe("стесняется знакомиться");
    expect(profile).not.toHaveProperty("photo");
  });
  it("rejects location links not supported by the story text", () => {
    const world = createSeed();
    const location = world.locations[0];
    if (!location) throw new Error("Missing test location");
    const metadata = { returningCharacterIds: [], usedArtifactIds: [], location: {}, newCharacters: [], linkedLocationIds: [location.id] };
    expect(() => validateContinuity(world, metadata, "Новое независимое приключение")).toThrow("Не подтверждена связь между мирами");
    expect(() => validateContinuity(world, metadata, `Путь из ${location.name} привёл в новую землю.`)).not.toThrow();
  });
});