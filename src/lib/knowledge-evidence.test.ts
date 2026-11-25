import { describe, expect, it } from "vitest";
import { callerEvidence, groundedKnowledgeTag } from "./knowledge-evidence";

describe("real-life evidence rather than invented biography", () => {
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
});
