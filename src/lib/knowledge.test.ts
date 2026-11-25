import { describe, expect, it } from "vitest";
import {
  COMMANDS,
  childRealityContext,
  knowledgeContext,
  knowledgeItems,
  parseKnowledgeCommand,
  worldWithKnowledge,
} from "./knowledge";
import { createSeed } from "./seed";
import { memoryTerms } from "./journal";

describe("knowledge rules", () => {
  it("uses facts as real-life constraints while keeping interests separate from possessions", () => {
    const world = createSeed();
    world.child = {
      name: "Антоша",
      age: 6,
      character: "",
      hobbies: "любит собак",
      favorites: "самокат",
    };
    world.knowledge = [
      {
        key: "no-dog",
        category: "fact",
        text: "У нас нет собаки",
        source: "parent",
        deleted: false,
      },
    ];
    const reality = childRealityContext(world);
    expect(reality.facts.map((tag) => tag.text)).toEqual([
      "Антоша",
      "6 лет",
      "самокат",
      "У нас нет собаки",
    ]);
    expect(reality.interests.map((tag) => tag.text)).toEqual(["любит собак"]);
    expect(reality.facts.some((tag) => /велосипед|дедушк/u.test(tag.text))).toBe(false);
  });
  it("a parent correction replaces an old bicycle with a scooter before writing", () => {
    const world = createSeed();
    world.child.favorites = "велосипед";
    world.knowledge = [
      {
        key: "child:favorites:0",
        category: "fact",
        text: "самокат",
        source: "parent",
        deleted: false,
      },
    ];
    const reality = childRealityContext(world);
    expect(reality.facts.some((tag) => tag.text === "самокат")).toBe(true);
    expect(reality.facts.some((tag) => tag.text === "велосипед")).toBe(false);
  });
  it("a dream about a bicycle is not an owned bicycle", () => {
    const world = createSeed();
    world.child.dream = "мечтает о велосипеде";
    expect(
      childRealityContext(world).facts.some((tag) => tag.text === "мечтает о велосипеде"),
    ).toBe(false);
    expect(
      childRealityContext(world).interests.some((tag) => tag.text === "мечтает о велосипеде"),
    ).toBe(true);
  });
  it("keeps the child's name and six-year age as separate facts", () => {
    const world = {
      ...createSeed(),
      child: { name: "Антоша", age: 6, character: "", hobbies: "", favorites: "" },
    };
    expect(knowledgeContext(world).childFacts.map((t) => t.text)).toEqual(["Антоша", "6 лет"]);
  });
  it("automatically projects actual story characters, locations and artifacts", () => {
    const world = createSeed();
    const tags = knowledgeContext(world).universeTags;
    for (const entity of [...world.characters, ...world.locations, ...world.artifacts])
      expect(tags.some((t) => t.text === entity.name)).toBe(true);
    expect(tags.every((t) => t.category !== "fact" && t.category !== "interest")).toBe(true);
  });
  it("does not display or highlight a deleted world entity", () => {
    const world = createSeed();
    const entity = world.characters[0];
    if (!entity) throw new Error("Fixture must contain a character");
    world.knowledge = [
      {
        key: `character:${entity.id}`,
        category: "character",
        text: entity.name,
        deleted: true,
        source: "parent",
      },
    ];
    expect(knowledgeItems(world).some((t) => t.text === entity.name)).toBe(false);
    expect(memoryTerms(world).some((t) => t.text === entity.name)).toBe(false);
    expect(worldWithKnowledge(world).characters.some((t) => t.id === entity.id)).toBe(false);
    expect(knowledgeContext(world).removed.map((t) => t.text)).toEqual([entity.name]);
  });
  it("edits a tag without changing the historical story text", () => {
    const world = createSeed();
    const entity = world.characters[0];
    if (!entity) throw new Error("Fixture must contain a character");
    const original = JSON.stringify(world.stories);
    world.knowledge = [
      {
        key: `character:${entity.id}`,
        category: "character",
        text: "Друг Робот Бип",
        deleted: false,
        source: "parent",
      },
    ];
    expect(knowledgeItems(world).some((t) => t.text === "Друг Робот Бип")).toBe(true);
    expect(knowledgeItems(world).some((t) => t.text === entity.name)).toBe(false);
    expect(worldWithKnowledge(world).characters.find((t) => t.id === entity.id)?.name).toBe(
      "Друг Робот Бип",
    );
    expect(JSON.stringify(world.stories)).toBe(original);
  });
  it("does not treat an ordinary chat sentence as a command", () => {
    expect(parseKnowledgeCommand("Может быть, добавить факт о космосе?")).toBeNull();
  });
  it("keeps manual friends in universe context and never in child facts", () => {
    const world = createSeed();
    world.knowledge = [
      {
        key: "manual-beep",
        category: "character",
        text: "Друг Робот Бип",
        deleted: false,
        source: "parent",
      },
    ];
    expect(
      worldWithKnowledge(world).characters.find((c) => c.id === "knowledge-manual-beep")?.name,
    ).toBe("Друг Робот Бип");
    expect(knowledgeContext(world).childFacts.some((t) => t.text === "Друг Робот Бип")).toBe(false);
  });
  for (const command of COMMANDS)
    it(`recognizes ${command.label} with its exact category`, () => {
      expect(parseKnowledgeCommand(`${command.label}: любит космос`)).toEqual({
        ...command,
        content: "любит космос",
      });
    });
});
