import { describe, expect, it } from "vitest";
import {
  COMMANDS,
  childRealityContext,
  knowledgeContext,
  knowledgeItems,
  memoryTags,
  parseKnowledgeCommand,
} from "./knowledge";
import { createDemoWorld as createSeed } from "@/test/demo-world";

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
    expect(reality.facts).toEqual(["Антоша", "6 лет", "самокат", "У нас нет собаки"]);
    expect(reality.interests).toEqual(["любит собак"]);
    expect(reality.facts.some((text) => /велосипед|дедушк/u.test(text))).toBe(false);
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
    expect(reality.facts.some((text) => text === "самокат")).toBe(true);
    expect(reality.facts.some((text) => text === "велосипед")).toBe(false);
  });
  it("a dream about a bicycle is not an owned bicycle", () => {
    const world = createSeed();
    world.child.dream = "мечтает о велосипеде";
    expect(childRealityContext(world).facts.some((text) => text === "мечтает о велосипеде")).toBe(
      false,
    );
    expect(
      childRealityContext(world).interests.some((text) => text === "мечтает о велосипеде"),
    ).toBe(true);
  });
  it("keeps the child's name and six-year age as separate facts", () => {
    const world = {
      ...createSeed(),
      child: { name: "Антоша", age: 6, character: "", hobbies: "", favorites: "" },
    };
    expect(knowledgeContext(world).childFacts.map((t) => t.text)).toEqual(["Антоша", "6 лет"]);
  });
  it("leaves the child's name and age out of the memory screen", () => {
    const world = {
      ...createSeed(),
      child: { name: "Антоша", age: 6, character: "смелый", hobbies: "космос", favorites: "" },
    };
    expect(memoryTags(world, "fact").map((t) => t.text)).toEqual(["смелый"]);
    expect(memoryTags(world, "interest").map((t) => t.text)).toEqual(["космос"]);
  });
  it("offers only facts and interests, never fictional entities", () => {
    expect(COMMANDS.map((command) => command.category)).toEqual(["fact", "interest"]);
    const categories = new Set(knowledgeItems(createSeed()).map((tag) => tag.category));
    for (const category of categories) expect(["fact", "interest"]).toContain(category);
  });
  it("does not treat an ordinary chat sentence as a command", () => {
    expect(parseKnowledgeCommand("Может быть, добавить факт о космосе?")).toBeNull();
  });
  for (const command of COMMANDS)
    it(`recognizes ${command.label} with its exact category`, () => {
      expect(parseKnowledgeCommand(`${command.label}: любит космос`)).toEqual({
        ...command,
        content: "любит космос",
      });
    });
});
