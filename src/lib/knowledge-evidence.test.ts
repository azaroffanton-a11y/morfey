import { describe, expect, it } from "vitest";
import { callerEvidence, groundedKnowledgeTag } from "./knowledge-evidence";

describe("real-life evidence rather than invented biography", () => {
  it("rejects an invented personal flashlight when the child only mentions the sea", () => {
    expect(
      groundedKnowledgeTag(
        {
          category: "fact",
          text: "Всегда берёт свой фонарик к морю",
          evidence: "У меня есть фонарик.",
        },
        ["Люблю море."],
        true,
      ),
    ).toBeNull();
  });
  it("rejects a mother's waiting habit supplied only by the Sphere", () => {
    const sources = callerEvidence("Сфера: Ты всегда ждёшь маму у окна.\nРебёнок: Я люблю море.");
    expect(
      groundedKnowledgeTag(
        { category: "fact", text: "Ждёт маму у окна", evidence: "Ты всегда ждёшь маму у окна." },
        sources,
        true,
      ),
    ).toBeNull();
  });
  it("preserves the absence of a family dog even if extraction wrongly asserts ownership", () => {
    expect(
      groundedKnowledgeTag(
        { category: "fact", text: "У ребёнка есть собака", evidence: "У нас нет собаки." },
        ["У нас нет собаки."],
        true,
      ),
    ).toBeNull();
  });
  it("cannot turn the child's scooter into an owned bicycle", () => {
    expect(
      groundedKnowledgeTag(
        { category: "fact", text: "У ребёнка есть велосипед", evidence: "У меня самокат." },
        ["У меня самокат."],
        true,
      ),
    ).toBeNull();
  });
  it("assistant-only family claims cannot supply fact evidence", () => {
    const sources = callerEvidence("Сфера: Ты гулял с дедушкой.\nРебёнок: Привет.");
    expect(
      groundedKnowledgeTag(
        { category: "fact", text: "Гулял с дедушкой", evidence: "Ты гулял с дедушкой." },
        sources,
        true,
      ),
    ).toBeNull();
  });
  it("parent statements retain their original negation", () => {
    expect(
      groundedKnowledgeTag(
        { category: "fact", text: "Есть собака", evidence: "Собаки нет." },
        ["Собаки нет."],
        false,
      ),
    ).toBeNull();
  });
  it("saves a tidy interest name built from the child's own words", () => {
    expect(
      groundedKnowledgeTag(
        {
          category: "interest",
          text: "морские маяки",
          evidence: "мне очень нравится про морской маяк слушать",
        },
        ["Ну, мне очень нравится про морской маяк слушать, да."],
        true,
      ),
    ).toEqual({ category: "interest", text: "Морские маяки" });
  });
  it("saves a tidy fact that keeps the child's negation", () => {
    expect(
      groundedKnowledgeTag(
        { category: "fact", text: "Нет собаки", evidence: "у нас вообще-то нет собаки" },
        ["А у нас вообще-то нет собаки."],
        true,
      )?.text,
    ).toBe("Нет собаки");
  });
  it("keeps a one-word interest the child named", () => {
    expect(
      groundedKnowledgeTag(
        { category: "interest", text: "Динозавры", evidence: "Динозавров" },
        ["Динозавров"],
        true,
      )?.text,
    ).toBe("Динозавры");
  });
  it("keeps the independently named Future interest", () => {
    expect(
      groundedKnowledgeTag(
        {
          category: "interest",
          text: "Будущее",
          evidence: "Будущее",
        },
        ["Будущее"],
        true,
      ),
    ).toEqual({ category: "interest", text: "Будущее" });
  });
  it("lets an interest be named by a generalising theme the quote supports", () => {
    const quote = "мне нравится собирать вертолёты и истребители";
    expect(
      groundedKnowledgeTag(
        { category: "interest", text: "авиация", evidence: quote },
        [quote],
        true,
      ),
    ).toEqual({ category: "interest", text: "Авиация" });
  });
  it("never widens a fact beyond the words of its proof", () => {
    const quote = "мне нравится собирать вертолёты и истребители";
    expect(
      groundedKnowledgeTag(
        { category: "fact", text: "Коллекция моделей самолётов", evidence: quote },
        [quote],
        true,
      ),
    ).toBeNull();
  });
  it("an interest still needs the child's own words as proof", () => {
    expect(
      groundedKnowledgeTag(
        { category: "interest", text: "Авиация", evidence: "люблю самолёты" },
        ["Люблю море."],
        true,
      ),
    ).toBeNull();
  });
  it("never saves a narrated sentence as a name", () => {
    const quote =
      "Сегодня я смотрел фильм назад в будущее и потом ещё долго думал про машину времени и про то, как она устроена";
    expect(
      groundedKnowledgeTag({ category: "interest", text: quote, evidence: quote }, [quote], true),
    ).toBeNull();
  });
  it("keeps a possession the child named, whatever form its prepositions take", () => {
    const said = "У меня есть банка со всякими деталями, проводами и микроплатами.";
    expect(
      groundedKnowledgeTag(
        { category: "fact", text: "Банка с деталями, проводами и микроплатами", evidence: said },
        [said],
        true,
      ),
    ).toEqual({ category: "fact", text: "Банка с деталями, проводами и микроплатами" });
    const place = "Мы во дворе построили шалаш.";
    expect(
      groundedKnowledgeTag(
        { category: "fact", text: "Шалаш в дворе", evidence: place },
        [place],
        true,
      ),
    ).not.toBeNull();
  });
  it("still refuses a thing the child never named beside matching grammar words", () => {
    const said = "У меня есть банка со всякими проводами.";
    expect(
      groundedKnowledgeTag(
        { category: "fact", text: "Банка с проводами и паяльник", evidence: said },
        [said],
        true,
      ),
    ).toBeNull();
  });
});
