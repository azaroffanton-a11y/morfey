import { describe, expect, it } from "vitest";
import {
  chooseConversationTopic,
  storyHandoff,
  handoffDirection,
  handoffOpeningImage,
  type RecentVoiceDialogue,
} from "./child-conversation";
import { countWords } from "./storycraft";
import { handoffThemes, unthemedHandoffImages } from "./story-handoff-images";

const call = (text: string): RecentVoiceDialogue => ({
  id: "past",
  date: "2026-11-24",
  source: "dialogue_only",
  lines: [{ role: "assistant", text }],
});

describe("conversation diversity and story bridge", () => {
  it("provides 72 distinct emergency images across 12 thematic directions", () => {
    expect(handoffThemes).toHaveLength(12);
    const all = [...unthemedHandoffImages, ...handoffThemes.flatMap((theme) => theme.images)];
    expect(new Set(all).size).toBe(72);
    for (const theme of handoffThemes) expect(theme.images).toHaveLength(5);
  });
  it("rotates all five robot images before reuse within recent call history", () => {
    const history: RecentVoiceDialogue[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < 5; i++) {
      const bridge = storyHandoff("", history, "same-seed", "Роботы");
      const image = handoffOpeningImage(bridge, "Роботы");
      expect(seen.has(image)).toBe(false);
      seen.add(image);
      history.push(call(bridge));
    }
    expect(seen.size).toBe(5);
  });
  it("selects a different interested horizon after the most recent space story", () => {
    expect(
      handoffDirection("Расскажи сказку", [], "rotation", {
        interests: ["Космос", "Роботы"],
        recentStories: ["Путешествие на космическую станцию"],
      }),
    ).toBe("Роботы");
  });
  it("does not replace an explicitly requested unknown theme with an interest", () => {
    expect(
      handoffDirection("Расскажи сказку про футбол", [], "unknown", {
        interests: ["Роботы"],
      }),
    ).toBe("Расскажи сказку про футбол");
  });
  it("does not pick a currently refused interest as emergency direction", () => {
    expect(
      handoffDirection("Расскажи сказку", [], "refusal", {
        interests: ["Космос", "Роботы"],
        excludedDirections: ["Не хочу космос сегодня"],
      }),
    ).toBe("Роботы");
  });
  it("has no default pier or boat when interests and topic are absent", () => {
    for (let i = 0; i < 150; i++)
      expect(storyHandoff("", [], String(i))).not.toMatch(/пристан|лодоч|парус/iu);
  });
  it("keeps every emergency image inside the 45–60-word spoken budget", () => {
    for (const theme of handoffThemes) {
      for (let i = 0; i < 80; i++) {
        const text = storyHandoff(
          "",
          [],
          String(i),
          theme.id === "time" ? "Перемещение во времени" : (theme.images[0] ?? ""),
        );
        expect(countWords(text)).toBeGreaterThanOrEqual(45);
        expect(countWords(text)).toBeLessThanOrEqual(60);
      }
    }
  });
  it("does not choose toys again after the Sphere asked about toys", () => {
    for (const seed of ["one", "two", "three", "four", "five"])
      expect(chooseConversationTopic([call("Какая у тебя любимая игрушка?")], seed).id).not.toBe(
        "play",
      );
  });
  it("avoids both most recent question topics even when their earlier frequency was lower", () => {
    const history = [call("Что ты любишь изобретать?"), call("Что нравится в сказках?")];
    for (const seed of ["one", "two", "three", "four"])
      expect(["making", "stories"]).not.toContain(chooseConversationTopic(history, seed).id);
  });
  it("caller interests alone do not mark a question as already asked", () => {
    const seed = "one";
    const empty = chooseConversationTopic([], seed);
    const history: RecentVoiceDialogue[] = [
      {
        ...call(""),
        lines: [
          { role: "user", text: "Я люблю игрушки, космос и сказки. Люблю изобретать. А ты?" },
        ],
      },
    ];
    expect(chooseConversationTopic(history, seed).id).toBe(empty.id);
  });
  it("rotates unused directions across calls instead of hardcoding a toy question", () => {
    expect(
      new Set(Array.from({ length: 18 }, (_, i) => chooseConversationTopic([], String(i)).id)).size,
    ).toBeGreaterThanOrEqual(8);
  });
  it("accepts a new complete 45–70-word preface without adding a second model request", () => {
    const text = storyHandoff("", [], "first");
    expect(countWords(text)).toBeGreaterThanOrEqual(45);
    expect(countWords(text)).toBeLessThanOrEqual(70);
    expect(storyHandoff(text, [], "other")).toBe(text);
  });
  it("replaces the same recent preface and its repeated sentences", () => {
    const first = storyHandoff("", [], "first");
    const next = storyHandoff(first, [call(first)], "first");
    expect(next).not.toBe(first);
    expect(countWords(next)).toBeGreaterThanOrEqual(45);
    expect(countWords(next)).toBeLessThanOrEqual(70);
  });
  it("rejects the old short technical bridge in favor of a full 45–70-word interlude", () => {
    const result = storyHandoff(
      "Сейчас я соберу для тебя новую сказку. Устраивайся поудобнее, я рядом.",
      [],
      "first",
    );
    expect(countWords(result)).toBeGreaterThanOrEqual(45);
    expect(countWords(result)).toBeLessThanOrEqual(70);
  });
  it("keeps all fallback combinations in the 45–70-word band", () => {
    for (let i = 0; i < 150; i++) {
      const result = storyHandoff("", [], String(i));
      expect(countWords(result)).toBeGreaterThanOrEqual(45);
      expect(countWords(result)).toBeLessThanOrEqual(70);
    }
  });
});
