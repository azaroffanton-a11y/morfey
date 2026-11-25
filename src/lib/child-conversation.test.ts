import { describe, expect, it } from "vitest";
import {
  chooseConversationTopic,
  storyHandoff,
  type RecentVoiceDialogue,
} from "./child-conversation";
import { countWords } from "./storycraft";

const call = (text: string): RecentVoiceDialogue => ({
  id: "past",
  date: "2026-11-24",
  source: "dialogue_only",
  lines: [{ role: "assistant", text }],
});

describe("conversation diversity and story bridge", () => {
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
