import { describe, expect, it } from "vitest";
import {
  chooseConversationTopic,
  storyHandoff,
  handoffDirection,
  type RecentVoiceDialogue,
} from "./child-conversation";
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
  it("accepts organic transitions without word-count or theme-keyword gates", () => {
    const short = "Тогда заглянем за эту дверь: там уже началось наше приключение.";
    const long =
      "В мастерской загорелась лампа. " +
      Array.from({ length: 18 }, (_, i) => `На полке номер ${i + 1} лежала необычная деталь.`).join(
        " ",
      );
    expect(storyHandoff(short, [], "first", "Роботы")).toBe(short);
    expect(storyHandoff(long, [], "second", "Роботы")).toBe(long);
  });
  it("never substitutes prepared phrases for missing or rejected speech", () => {
    for (const text of [
      "",
      "Закрой глаза.",
      "Сейчас я соберу сказку.",
      "Что ты хочешь?",
      "Незаконченная мысль",
    ])
      expect(storyHandoff(text, [], "first", "Роботы")).toBe("");
  });
  it("does not replay an identical recent bridge", () => {
    const text = "За круглой дверью послышался лёгкий стук. Приключение начинается.";
    expect(storyHandoff(text, [call(text)], "first")).toBe("");
  });
});
