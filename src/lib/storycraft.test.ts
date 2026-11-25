import { describe, expect, it } from "vitest";
import {
  freshUniverse,
  groundedStoryMetadata,
  parseProse,
  personalization,
  storyAudience,
  validateContinuity,
} from "./storycraft";
import { createSeed } from "./seed";

const prose = (words: number, scenes: number) =>
  "# Сказка\n" +
  Array.from(
    { length: scenes },
    (_, i) =>
      `## Часть ${i + 1}\n${Array(Math.floor(words / scenes) + (i < words % scenes ? 1 : 0))
        .fill("сказка")
        .join(" ")}`,
  ).join("\n");
describe("Personal story rules", () => {
  it("targets 7–10-year-olds without replacing the child's real age", () => {
    expect(storyAudience(7)).toEqual({
      targetAge: { min: 7, max: 10 },
      childAge: 7,
      listeningLevel: "independent",
    });
    expect(storyAudience(10)).toEqual({
      targetAge: { min: 7, max: 10 },
      childAge: 10,
      listeningLevel: "layered",
    });
    expect(storyAudience(5)).toEqual({
      targetAge: { min: 7, max: 10 },
      childAge: 5,
      listeningLevel: "simplified",
    });
  });
  it("drops invented links, characters, items and resolutions from an empty universe without changing the story", () => {
    const raw = {
      summary: "Сказка",
      genre: "сказка",
      mood: "calm" as const,
      art: "forest" as const,
      returningCharacterIds: ["invented"],
      usedArtifactIds: ["invented"],
      location: { existingId: "invented", name: "Мастерская", description: "" },
      linkedLocationIds: ["new-place", "Мастерская"],
      newCharacters: [{ name: "Лишний", kind: "", description: "", speechStyle: "" }],
      newArtifact: { name: "Лишний предмет", description: "", icon: "key" },
      resolvedThreadStoryIds: ["invented"],
      openThread: "",
    };
    const text = "Миша пришёл в Мастерскую.";
    const result = groundedStoryMetadata(freshUniverse(createSeed()), raw, text);
    expect(result.linkedLocationIds).toEqual([]);
    expect(result.returningCharacterIds).toEqual([]);
    expect(result.usedArtifactIds).toEqual([]);
    expect(result.resolvedThreadStoryIds).toEqual([]);
    expect(result.newCharacters).toEqual([]);
    expect(result.newArtifact).toBeNull();
    expect(result.location).not.toHaveProperty("existingId");
    expect(() => validateContinuity(freshUniverse(createSeed()), result, text)).not.toThrow();
  });
  it("accepts complete 750–1250-word stories, including the rejected 999-word case", () => {
    expect(parseProse(prose(750, 6)).scenes).toHaveLength(6);
    expect(parseProse(prose(1250, 8)).scenes).toHaveLength(8);
    expect(parseProse(prose(999, 7)).scenes).toHaveLength(7);
    expect(() => parseProse(prose(749, 7))).toThrow();
    expect(() => parseProse(prose(1251, 7))).toThrow();
  });
  it("keeps supported returning characters, artifacts, locations and resolved threads", () => {
    const world = createSeed();
    const raw = {
      summary: "Сказка",
      genre: "сказка",
      mood: "calm" as const,
      art: "forest" as const,
      returningCharacterIds: ["robi"],
      usedArtifactIds: ["meteor"],
      location: { existingId: "zeta", name: "Планета Зета-9", description: "" },
      linkedLocationIds: ["moon"],
      newCharacters: [],
      newArtifact: null,
      resolvedThreadStoryIds: ["s1"],
      openThread: "",
    };
    const result = groundedStoryMetadata(
      world,
      raw,
      "Роби взял Поющий осколок метеорита на Планета Зета-9 и пришёл в Лунная гавань.",
    );
    expect(result.returningCharacterIds).toEqual(["robi"]);
    expect(result.usedArtifactIds).toEqual(["meteor"]);
    expect(result.location.existingId).toBe("zeta");
    expect(result.linkedLocationIds).toEqual(["moon"]);
    expect(result.resolvedThreadStoryIds).toEqual(["s1"]);
  });
  it("still requires 6–8 complete scenes", () => {
    expect(() => parseProse(prose(1100, 5))).toThrow();
    expect(() => parseProse(prose(1100, 9))).toThrow();
  });
  it("preserves child and voice, removes the entire world and cooldown", () => {
    const old = createSeed();
    const next = freshUniverse(old);
    expect(next.child).toEqual(old.child);
    expect(next.voice).toEqual(old.voice);
    for (const key of ["stories", "characters", "locations", "artifacts", "memory"] as const)
      expect(next[key]).toEqual([]);
    expect(next.lastGeneratedAt).toBeNull();
    expect(next.job).toBeNull();
  });
  it("passes character, hobbies and favorite toys and events unchanged", () => {
    expect(
      personalization({
        name: "Антон",
        age: 6,
        character: "настойчивый",
        hobbies: "динозавры",
        favorites: "плюшевый лис, поездка на море",
      }),
    ).toEqual({
      name: "Антон",
      age: 6,
      character: "настойчивый",
      hobbies: "динозавры",
      favorites: "плюшевый лис, поездка на море",
    });
  });
  it("allows a standalone story without old characters or artifacts", () => {
    expect(() =>
      validateContinuity(
        createSeed(),
        { returningCharacterIds: [], usedArtifactIds: [], location: {}, newCharacters: [] },
        "Новое приключение",
      ),
    ).not.toThrow();
  });
  it("rejects invented canonical links", () => {
    expect(() =>
      validateContinuity(
        createSeed(),
        {
          returningCharacterIds: ["unknown"],
          usedArtifactIds: [],
          location: {},
          newCharacters: [],
        },
        "Сказка",
      ),
    ).toThrow();
  });
  it("passes optional confirmed habits, dreams, comfort and difficulties without inventing photo facts", () => {
    const child = {
      name: "Антон",
      age: 6,
      character: "любопытный",
      hobbies: "космос",
      favorites: "сейф",
      dream: "увидеть кита",
      habits: "строит штабы из подушек",
      comfort: "плюшевый заяц",
      growth: "стесняется знакомиться",
      photo: "data:image/jpeg;base64,example",
    };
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
    const metadata = {
      returningCharacterIds: [],
      usedArtifactIds: [],
      location: {},
      newCharacters: [],
      linkedLocationIds: [location.id],
    };
    expect(() => validateContinuity(world, metadata, "Новое независимое приключение")).toThrow(
      "Не подтверждена связь между мирами",
    );
    expect(() =>
      validateContinuity(world, metadata, `Путь из ${location.name} привёл в новую землю.`),
    ).not.toThrow();
  });
});
