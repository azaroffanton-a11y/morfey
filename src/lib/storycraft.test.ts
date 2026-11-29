import { describe, expect, it } from "vitest";
import {
  parseProse,
  personalization,
  storyAudience,
  STORYCRAFT_SYSTEM,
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
  it("keeps real-life facts optional and rotates them and the opening between stories", () => {
    expect(STORYCRAFT_SYSTEM).toContain("сказка может обойтись без единой вещи из фактов");
    expect(STORYCRAFT_SYSTEM).toContain(
      "уже звучавшие в alreadyTold, в новой сказке не появляются",
    );
    expect(STORYCRAFT_SYSTEM).toContain("Это не запрет на обычный быт");
    expect(STORYCRAFT_SYSTEM).toContain(
      "Не начинай там же и с того же занятия, что сказки из alreadyTold",
    );
  });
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
  it("asks the author for story beats instead of a word count", () => {
    expect(STORYCRAFT_SYSTEM).toContain("Не считай слова: объём задаёт сюжет");
    expect(STORYCRAFT_SYSTEM).not.toMatch(/\d+–\d+ слов, не считая/u);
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
  it("names no particular child, relative or possession as a default", () => {
    expect(STORYCRAFT_SYSTEM).not.toMatch(/Антош|Антон|Лёв|квадроцикл|мастерск[аоу]й папы|папин/iu);
  });
  it("treats mother and father as the default family, overridable by the parent", () => {
    expect(STORYCRAFT_SYSTEM).toContain("У героя по умолчанию есть мама и папа");
    expect(STORYCRAFT_SYSTEM).toContain(
      "Если факты или слова родителя говорят о семье иначе, следуй им буквально",
    );
  });
  it("keeps other relatives and parents' biography behind confirmed facts", () => {
    expect(STORYCRAFT_SYSTEM).toContain(
      "бабушка, дедушка, брат, сестра или кто-то другой — появляются, только если названы в фактах",
    );
    expect(STORYCRAFT_SYSTEM).toContain("не придумывай им имён, профессий, привычек");
  });
  it("introduces an unconfirmed adult in the scene without invented prior acquaintance", () => {
    expect(STORYCRAFT_SYSTEM).toContain("Покажи само знакомство в сцене");
    expect(STORYCRAFT_SYSTEM).toContain(
      "Не называй неподтверждённого человека давним соседом, знакомым семьи или прежним дарителем",
    );
    expect(STORYCRAFT_SYSTEM).toContain("Не выдумывай прошлых встреч, подарков, обещаний и услуг");
  });
  it("considers confirmed family first without inventing their skills or belongings", () => {
    expect(STORYCRAFT_SYSTEM).toContain(
      "сначала рассмотри подтверждённых близких и допустимых маму или папу",
    );
    expect(STORYCRAFT_SYSTEM).toContain("не делай семью обязательной частью сюжета");
    expect(STORYCRAFT_SYSTEM).toContain(
      "Само наличие близкого не подтверждает его профессию, умения, инструменты или владение прибором",
    );
  });
  it("shows the handover of an unknown object instead of inventing an earlier family gift", () => {
    expect(STORYCRAFT_SYSTEM).toContain("Если вещь передаёт взрослый, покажи передачу сейчас");
    expect(STORYCRAFT_SYSTEM).toContain("ни от постороннего, ни от подтверждённого близкого");
    expect(STORYCRAFT_SYSTEM).toContain(
      "Подтверждённое родство не подтверждает происхождение вещи",
    );
  });
  it("asks for a gradual real-life opening and a self-contained new story", () => {
    expect(STORYCRAFT_SYSTEM).toContain("Не переноси героя в волшебное место за две-три фразы");
    expect(STORYCRAFT_SYSTEM).toContain("Не возвращай прежних героев, места и предметы");
  });
  it("builds the plot as a causal chain with an early planted detail and a tested wrong guess", () => {
    expect(STORYCRAFT_SYSTEM).toContain("События связаны как «поэтому» и «но», а не как «а потом»");
    expect(STORYCRAFT_SYSTEM).toContain(
      "Важное для развязки не появляется впервые в самой развязке",
    );
    expect(STORYCRAFT_SYSTEM).toContain("Первое объяснение героя разумно, но неверно");
  });
  it("keeps wonder central and shows the magic rule before anything depends on it", () => {
    expect(STORYCRAFT_SYSTEM).toContain("это сказка о чуде, а не расследование");
    expect(STORYCRAFT_SYSTEM).toContain(
      "Правило слушатель видит в действии раньше, чем от него начинает что-то зависеть",
    );
    expect(STORYCRAFT_SYSTEM).toContain("Решающая мысль принадлежит только ему");
  });
  it("starts magic with the hero's own hands and keeps materials real", () => {
    expect(STORYCRAFT_SYSTEM).toContain("Волшебство запускает сам герой простым действием");
    expect(STORYCRAFT_SYSTEM).toContain("посмотри в alreadyTold, чем чудо включали раньше");
    expect(STORYCRAFT_SYSTEM).toContain("два-четыре раза за сказку");
    expect(STORYCRAFT_SYSTEM).toContain("Не выдумывай небывалых веществ и свойств");
    expect(STORYCRAFT_SYSTEM).toContain("в решающей сцене герой снова запускает его своими руками");
    expect(STORYCRAFT_SYSTEM).toContain("затем двенадцать коротких строк-заметок для себя");
  });
  it("tells through action and humour instead of poetic contemplation", () => {
    expect(STORYCRAFT_SYSTEM).toContain("фраз, где ничего не происходит, нет");
    expect(STORYCRAFT_SYSTEM).toContain("Не пиши картин настроения, иносказаний");
    expect(STORYCRAFT_SYSTEM).toContain("Юмор добрый и растёт из самой ситуации");
  });
  it("never lets a stated limit be broken quietly", () => {
    expect(STORYCRAFT_SYSTEM).toContain("никто не нарушает и не обходит их молча");
    expect(STORYCRAFT_SYSTEM).toContain("Герой побеждает не вопреки правилу, а с его помощью");
  });
  it("makes the companion an active partner who never solves the mystery", () => {
    expect(STORYCRAFT_SYSTEM).toContain("живой напарник, а не молчаливый наблюдатель");
    expect(STORYCRAFT_SYSTEM).toContain("но не выдают разгадку");
  });
  it("leaves the conclusion unspoken", () => {
    expect(STORYCRAFT_SYSTEM).toContain(
      "ни герои, ни рассказчик не говорят, чему научило приключение",
    );
    expect(STORYCRAFT_SYSTEM).toContain("последний спокойный кадр без слов о выводе");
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
