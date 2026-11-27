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
      )?.text,
    ).toBe("У нас нет собаки.");
  });
  it("cannot turn the child's scooter into an owned bicycle", () => {
    expect(
      groundedKnowledgeTag(
        { category: "fact", text: "У ребёнка есть велосипед", evidence: "У меня самокат." },
        ["У меня самокат."],
        true,
      )?.text,
    ).toBe("У меня самокат.");
  });
  it("an interest in dogs does not become dog ownership", () => {
    expect(
      groundedKnowledgeTag(
        { category: "interest", text: "Есть собака", evidence: "Люблю собак." },
        ["Люблю собак."],
        true,
      )?.text,
    ).toBe("Люблю собак.");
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
  it("today's refusal is not saved as a permanent interest", () => {
    expect(
      groundedKnowledgeTag(
        { category: "interest", text: "Не любит космос", evidence: "Сегодня не хочу космос." },
        ["Сегодня не хочу космос."],
        true,
      ),
    ).toBeNull();
  });
  it("a refusal of the current offer does not need a today marker to stay temporary", () => {
    expect(
      groundedKnowledgeTag(
        { category: "interest", text: "Не любит космос", evidence: "Не хочу космос." },
        ["Не хочу космос."],
        true,
      ),
    ).toBeNull();
  });
  it("a fictional dog does not become a family pet", () => {
    expect(
      groundedKnowledgeTag(
        { category: "fact", text: "Есть собака", evidence: "В сказке у меня будет собака." },
        ["В сказке у меня будет собака."],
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
      )?.text,
    ).toBe("Собаки нет.");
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
  it("drops a one-word answer fragment the child never turned into a theme", () => {
    expect(
      groundedKnowledgeTag(
        { category: "interest", text: "Морские маяки", evidence: "Морской" },
        ["Морской"],
        true,
      ),
    ).toBeNull();
    expect(
      groundedKnowledgeTag(
        { category: "interest", text: "Путешествия на поезде", evidence: "Поехать" },
        ["Поехать"],
        true,
      ),
    ).toBeNull();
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
});
