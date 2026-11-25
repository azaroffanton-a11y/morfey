import { describe, it, expect } from "vitest";
import { buildWorldContext, mergeStory, storyWritingContext } from "./world-context";
import { prepareStoryBrief } from "./story-brief";
import { createSeed } from "./seed";
import { COOLDOWN_MS } from "./cooldown";
import type { GeneratedStory } from "./story.functions";
const standalone: GeneratedStory = {
  title: "Маяк",
  summary: "Новая земля",
  genre: "adventure",
  mood: "wonder",
  art: "sea",
  scenes: [],
  returningCharacterIds: [],
  newCharacters: [],
  location: { name: "Архипелаг Спящих Маяков", description: "Острова маяков" },
  usedArtifactIds: [],
  newArtifact: null,
  openThread: "",
};
describe("Cloud world rules", () => {
  it("does not promote sea interests or a fictional flashlight into household facts", () => {
    const world = createSeed();
    world.child = {
      name: "Лёва",
      age: 8,
      character: "",
      hobbies: "Морские глубины",
      favorites: "",
    };
    world.knowledge = [];
    world.artifacts = [
      {
        id: "shadow-light",
        name: "Фонарик для разговора с тенью",
        description: "Сказочный фонарик смотрителя",
        icon: "star",
        foundInStoryId: "lighthouse",
        usedInStoryIds: [],
      },
    ];
    const context = storyWritingContext(world);
    expect(context.reality.facts.map((tag) => tag.text)).toEqual(["Лёва", "8 лет"]);
    expect(context.reality.interests.map((tag) => tag.text)).toEqual(["Морские глубины"]);
    expect(context.archive.artifacts.map((entry) => entry.name)).toEqual([
      "Фонарик для разговора с тенью",
    ]);
  });
  it("keeps dog absence and scooter ownership exact despite a fictional story request", () => {
    const world = createSeed();
    world.child = { name: "Лёва", age: 8, character: "", hobbies: "", favorites: "" };
    world.knowledge = [
      {
        key: "no-dog",
        category: "fact",
        text: "У нас нет собаки.",
        source: "parent",
        deleted: false,
      },
      {
        key: "scooter",
        category: "fact",
        text: "У меня самокат.",
        source: "voice",
        deleted: false,
      },
    ];
    const brief = prepareStoryBrief(
      [{ role: "user", text: "Расскажи сказку про волшебную собаку и велосипед." }],
      "",
      [],
      "fiction-not-ownership",
    );
    const context = storyWritingContext(world, brief);
    expect(context.reality.facts.map((tag) => tag.text)).toEqual([
      "Лёва",
      "8 лет",
      "У нас нет собаки.",
      "У меня самокат.",
    ]);
    expect(context.currentStory).toEqual(brief);
  });
  it("does not restore a deleted household habit from the original profile", () => {
    const world = createSeed();
    world.child = {
      name: "Лёва",
      age: 8,
      character: "",
      hobbies: "",
      favorites: "",
      habits: "Ждёт маму у окна",
    };
    world.knowledge = [
      {
        key: "child:habits:0",
        category: "fact",
        text: "Ждёт маму у окна",
        source: "parent",
        deleted: true,
      },
    ];
    const context = storyWritingContext(world);
    expect(context.reality.facts.map((tag) => tag.text)).toEqual(["Лёва", "8 лет"]);
    expect(context.reality.removed.map((tag) => tag.text)).toEqual(["Ждёт маму у окна"]);
  });
  it("keeps recent friends in the full archive without automatically suggesting another return", () => {
    const world = createSeed();
    const friend = world.characters[0];
    const previous = world.stories[0];
    if (!friend || !previous) throw new Error("Missing fixture");
    world.stories = [{ ...previous, characterIds: [friend.id] }];
    world.memory = [{ storyId: previous.id, note: "Ключ остался у маяка" }];
    const context = storyWritingContext(world);
    expect(context.optionalReturns.characters.some((entry) => entry.id === friend.id)).toBe(false);
    expect(context.archive.characters.some((entry) => entry.id === friend.id)).toBe(true);
    expect(context.archive.openThreads).toContain("Ключ остался у маяка");
    expect(context.memory).toEqual(world.memory);
    expect(context.currentStory).toBeNull();
  });
  it("an explicit request can return a recent friend without a five-story waiting quota", () => {
    const world = createSeed();
    const friend = world.characters[0];
    const previous = world.stories[0];
    if (!friend || !previous) throw new Error("Missing fixture");
    world.stories = [{ ...previous, characterIds: [friend.id] }];
    const brief = prepareStoryBrief(
      [{ role: "user", text: `Расскажи сказку про ${friend.name}.` }],
      "",
      [],
      "return",
    );
    const context = storyWritingContext(world, brief);
    expect(context.optionalReturns.characters.some((entry) => entry.id === friend.id)).toBe(true);
    expect(context.currentStory).toEqual(brief);
  });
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
    expect(next.locations.filter((l) => l.id !== known.id && l.id !== added?.id)).toEqual(
      world.locations.filter((l) => l.id !== known.id),
    );
  });
});
