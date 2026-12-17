import { describe, expect, it } from "vitest";
import { callerEvidence, dialogueExchanges, groundedKnowledgeTag } from "./knowledge-evidence";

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
    const sources = callerEvidence("Морфей: Ты всегда ждёшь маму у окна.\nРебёнок: Я люблю море.");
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
    const sources = callerEvidence("Морфей: Ты гулял с дедушкой.\nРебёнок: Привет.");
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
  it("keeps a real possession when a pause split the child's sentence into separate turns", () => {
    const quote = "у меня есть дома инструменты в ящике";
    expect(
      groundedKnowledgeTag(
        { category: "fact", text: "Дома есть инструменты в ящике", evidence: quote },
        ["у меня есть дома", "инструменты в ящике"],
        true,
      ),
    ).toEqual({ category: "fact", text: "Дома есть инструменты в ящике" });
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

describe("a fact confirmed in answer to the Sphere's direct question", () => {
  const lines = [
    { role: "assistant" as const, text: "Ты занимаешься хоккеем?" },
    { role: "user" as const, text: "Да, мы на тренировке " },
    { role: "user" as const, text: "отрабатываем финты." },
    { role: "assistant" as const, text: "У тебя есть собака?" },
    { role: "user" as const, text: "Нет, собаки нет." },
    { role: "assistant" as const, text: "Ты всегда ждёшь маму у окна." },
    { role: "user" as const, text: "Я люблю море." },
  ];
  const exchanges = dialogueExchanges(lines);
  const sources = lines.filter((line) => line.role === "user").map((line) => line.text);
  const fact = (text: string, evidence: string, asked?: string) =>
    groundedKnowledgeTag({ category: "fact", text, evidence, asked }, sources, true, exchanges);

  it("pairs each caller turn with the line it answered", () => {
    expect(exchanges[0]).toEqual({
      asked: "Ты занимаешься хоккеем?",
      said: "Да, мы на тренировке отрабатываем финты.",
    });
    expect(exchanges).toHaveLength(3);
  });
  it("lets the confirmed question name the activity", () => {
    expect(fact("Хоккей, тренировки", "Да, мы на тренировке", "Ты занимаешься хоккеем?")).toEqual({
      category: "fact",
      text: "Хоккей, тренировки",
    });
  });
  it("still rejects the same name without the question it answered", () => {
    expect(fact("Хоккей, тренировки", "Да, мы на тренировке")).toBeNull();
  });
  it("never borrows a question that a different turn answered", () => {
    expect(fact("Хоккей", "Я люблю море.", "Ты занимаешься хоккеем?")).toBeNull();
  });
  it("keeps the child's own negation over the question's wording", () => {
    expect(fact("Собака", "Нет, собаки нет.", "У тебя есть собака?")).toBeNull();
  });
  it("adds nothing beyond the question and the answer", () => {
    expect(fact("Хоккей в школе", "Да, мы на тренировке", "Ты занимаешься хоккеем?")).toBeNull();
  });
});
