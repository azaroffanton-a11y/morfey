import { describe, expect, it } from "vitest";
import {
  parseProse,
  personalization,
  storyAudience,
  storyText,
  metadataSchema,
  openingSummary,
  STORYCRAFT_SYSTEM,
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
  it("makes the audience child the protagonist while keeping reality as optional personal strokes", () => {
    expect(STORYCRAFT_SYSTEM).toContain("— audience: имя и возраст ребёнка — главного героя сказки.");
    expect(STORYCRAFT_SYSTEM).toContain(
      "— reality: сведения о настоящей привычной жизни ребёнка. guards — границы правды: не противоречь им, но упоминать не обязан; по умолчанию у ребёнка есть мама и папа, если guards или parentNotes не говорят иначе. optional — необязательные штрихи индивидуальности ребёнка в сказках и используются при необходимости только те, которые нужны для органичного обогащения истории.",
    );
    expect(STORYCRAFT_SYSTEM).toContain("— Уютный финал: История приносит чувство завершённости, оставляет светлое тёплое послевкусие и плавно затихает в естественной обстановке финала");
  });
  it("calibrates the tale by the profile's own age and name, with no fixed target age", () => {
    expect(storyAudience({ name: "Антон", age: 7 })).toEqual({
      childAge: 7,
      listeningLevel: "independent",
      scenes: { min: 5, max: 5 },
      heroGender: "male",
    });
    expect(storyAudience({ name: "Алиса", age: 10 })).toEqual({
      childAge: 10,
      listeningLevel: "layered",
      scenes: { min: 6, max: 6 },
      heroGender: "female",
    });
    expect(storyAudience({ name: "Саша", age: 4 })).toEqual({
      childAge: 4,
      listeningLevel: "simplified",
      scenes: { min: 4, max: 4 },
    });
    expect(storyAudience({ name: "Маша", age: 5 }).listeningLevel).toBe("simplified");
    expect(storyAudience({ name: "Маша", age: 6 }).scenes).toEqual({ min: 5, max: 5 });
    expect(storyAudience({ name: "Маша", age: 8 }).listeningLevel).toBe("independent");
    expect(storyAudience({ name: "Маша", age: 9 }).scenes).toEqual({ min: 6, max: 6 });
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
  it("keeps the eight-point author plan out of the scene text and preserves the complete tale", () => {
    const plan = "План\n" + Array.from({ length: 8 }, (_, i) => `${i + 1}. Рабочая запись ${i + 1}`).join("\n");
    const tale = "# Маяк\n## На берегу\nМаша повернула кольцо маяка.\n\n## Домой\nМаша вернулась домой со значком.";
    const text = storyText(`${plan}\n${tale}`);
    expect(text).toBe(tale);
    expect(parseProse(text).scenes.map((scene) => scene.text)).toEqual([
      "Маша повернула кольцо маяка.",
      "Маша вернулась домой со значком.",
    ]);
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
  it("keeps the approved rule for clear stories heard aloud", () => {
    expect(STORYCRAFT_SYSTEM).toContain(
      "— Простота и ясность: Сказку слушают на слух — ребёнок должен легко представить происходящее и пересказать сюжет. Выбирай обычные, знакомые по возрасту слова. Избегай метафор, абстракций и витиеватых речей, не одушевляй неживые предметы. Персонажи говорят просто и естественно. Чудо осязаемо и понятно.",
    );
  });
  it("keeps the approved rule for a fresh heroic task and methods", () => {
    expect(STORYCRAFT_SYSTEM).toContain(
      "— Роль героя и свежесть сюжета: Категорически избегай шаблонов и повторений — герой каждый раз решает принципиально новую задачу новыми методами в новых условиях и среде.",
    );
  });
});
