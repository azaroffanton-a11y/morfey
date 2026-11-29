import { describe, expect, it } from "vitest";
import {
  parseProse,
  personalization,
  storyAudience,
  storyText,
  metadataSchema,
  openingSummary,
} from "./storycraft";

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
  it("accepts a complete story of any length and scene count", () => {
    for (const [words, scenes] of [
      [520, 5],
      [640, 6],
      [999, 7],
      [1400, 8],
      [1100, 9],
      [300, 4],
    ] as const) {
      const story = parseProse(prose(words, scenes));
      expect(story.scenes).toHaveLength(scenes);
      expect(story.scenes.every((scene) => scene.text)).toBe(true);
    }
  });
  it("keeps a finished story whose scene markers are missing or use three hashes", () => {
    const paragraph = (words: number) => Array(words).fill("сказка").join(" ");
    const unmarked = `# Железный фигурист\n\n${Array.from({ length: 21 }, () => paragraph(40)).join("\n\n")}`;
    const story = parseProse(unmarked);
    expect(story.title).toBe("Железный фигурист");
    expect(story.scenes).toHaveLength(6);
    expect(story.scenes.map((scene) => scene.text).join("\n\n")).toBe(
      unmarked.split("\n\n").slice(1).join("\n\n"),
    );
    expect(parseProse(prose(900, 7).replaceAll("## ", "### ")).scenes).toHaveLength(7);
  });
  it("never loses a story to a missing title, a single block of text or an empty scene", () => {
    const sentences = Array.from(
      { length: 60 },
      (_, i) => `Герой сделал шаг номер ${i} и огляделся.`,
    );
    const block = parseProse(sentences.join(" "));
    expect(block.title).toBe("Сказка на ночь");
    expect(block.scenes.length).toBeGreaterThan(1);
    expect(block.scenes.map((scene) => scene.text).join(" ")).toBe(sentences.join(" "));
    const untitled = parseProse("## Утро\nГерой проснулся.\n## Вечер\nГерой уснул.");
    expect(untitled.title).toBe("Сказка на ночь");
    expect(untitled.scenes.map((scene) => scene.title)).toEqual(["Утро", "Вечер"]);
    const hollow = parseProse(
      "# Маяк\n## Утро\nГерой проснулся.\n## Пусто\n\n## Вечер\nГерой уснул.",
    );
    expect(hollow.scenes.map((scene) => scene.title)).toEqual(["Утро", "Вечер"]);
    expect(parseProse("# Маяк\n\nКороткая сказка.").scenes).toEqual([
      { title: "Часть 1", text: "Короткая сказка.", sfx: "wind" },
    ]);
  });
  it("fails only when no story text arrived", () => {
    expect(() => parseProse("")).toThrow();
    expect(() => parseProse("# Только название")).toThrow();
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
  it("drops the author's working plan so only the tale is parsed and narrated", () => {
    expect(storyText("План\nразгадка: ключ\n\n# Название\n## Сцена\nТекст")).toBe(
      "# Название\n## Сцена\nТекст",
    );
    expect(storyText("# Название\n## Сцена\nТекст")).toBe("# Название\n## Сцена\nТекст");
    expect(storyText("План\nразгадка: ключ\n\n## Сцена\nТекст")).toBe("## Сцена\nТекст");
    expect(storyText("План\nразгадка: ключ\n\nГерой вышел во двор.")).toBe("Герой вышел во двор.");
  });
  it("starts the tale at its title even when the working plan carries its own heading", () => {
    expect(storyText("## План\nразгадка: ключ\n\n# Название\n## Сцена\nТекст")).toBe(
      "# Название\n## Сцена\nТекст",
    );
  });
  it("never rejects a story description over an unexpected label", () => {
    const parsed = metadataSchema.parse({
      summary: "Антон находит старый приёмник.",
      genre: "сказка",
      mood: "mystery",
      art: "retro",
    });
    expect(parsed.art).toBe("moon");
    expect(parsed.mood).toBe("mystery");
    expect(metadataSchema.parse({}).summary).toBe("");
    expect(openingSummary([{ text: "Герой вышел во двор. Там было тихо." }])).toBe(
      "Герой вышел во двор. Там было тихо.",
    );
  });
});
