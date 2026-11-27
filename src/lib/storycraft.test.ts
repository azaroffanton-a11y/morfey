import { describe, expect, it } from "vitest";
import {
  parseProse,
  personalization,
  storyAudience,
  STORYCRAFT_SYSTEM,
  storyText,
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
    expect(STORYCRAFT_SYSTEM).toContain("уже звучавшие в alreadyTold, в новой сказке не появляются");
    expect(STORYCRAFT_SYSTEM).toContain("Это не запрет на обычный быт");
    expect(STORYCRAFT_SYSTEM).toContain("Не начинай там же и с того же занятия, что сказки из alreadyTold");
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
  it("accepts complete 700–1250-word stories, including the rejected 999-word case", () => {
    expect(parseProse(prose(700, 6)).scenes).toHaveLength(6);
    expect(parseProse(prose(1250, 8)).scenes).toHaveLength(8);
    expect(parseProse(prose(999, 7)).scenes).toHaveLength(7);
    expect(() => parseProse(prose(699, 7))).toThrow();
    expect(() => parseProse(prose(1251, 7))).toThrow();
  });
  it("keeps a finished story whose scene markers are missing or use three hashes", () => {
    const paragraph = (words: number) => Array(words).fill("сказка").join(" ");
    const unmarked = `# Железный фигурист\n\n${Array.from({ length: 21 }, () => paragraph(40)).join("\n\n")}`;
    const story = parseProse(unmarked);
    expect(story.title).toBe("Железный фигурист");
    expect(story.scenes).toHaveLength(7);
    expect(story.scenes.every((scene) => scene.text.split("\n\n").length === 3)).toBe(true);
    expect(story.scenes.map((scene) => scene.text).join("\n\n")).toBe(
      unmarked.split("\n\n").slice(1).join("\n\n"),
    );
    expect(parseProse(prose(900, 7).replaceAll("## ", "### ")).scenes).toHaveLength(7);
    expect(() => parseProse(`# Название\n\n${paragraph(900)}`)).toThrow();
    expect(() => parseProse(paragraph(900))).toThrow();
  });
  it("still requires 6–8 complete scenes", () => {
    expect(() => parseProse(prose(1100, 5))).toThrow();
    expect(() => parseProse(prose(1100, 9))).toThrow();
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
    expect(STORYCRAFT_SYSTEM).toContain("Волшебство запускает сам герой простым действием рук");
    expect(STORYCRAFT_SYSTEM).toContain("два-четыре раза за сказку");
    expect(STORYCRAFT_SYSTEM).toContain("Не выдумывай небывалых веществ и свойств");
    expect(STORYCRAFT_SYSTEM).toContain("в решающей сцене герой снова запускает его своими руками");
    expect(STORYCRAFT_SYSTEM).toContain("затем семь строк по одной фразе");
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
  });
});
