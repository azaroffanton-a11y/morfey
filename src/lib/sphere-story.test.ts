import { describe, expect, it } from "vitest";
import {
  narrationText,
  storyConfirmation,
  storyRequestSchema,
  type StoryIntent,
} from "./sphere-story";

const prepare = (confirmation: string, offerTurns: number[] = []): StoryIntent => ({
  intent: "prepare",
  confirmation,
  offerTurns,
  handoff: "",
  waiting: [],
});
describe("semantic story evidence", () => {
  it("accepts any wording when its semantic decision cites the current caller turn", () => {
    for (const text of ["Давай. А про что?", "Я готов слушать", "Начинай уже", "Мне бы про море"]) {
      expect(storyConfirmation([{ role: "user", text }], prepare(text))).toBe(true);
    }
  });
  it("never treats absence of refusal or an ordinary yes as consent", () => {
    const lines = [
      { role: "assistant" as const, text: "Любишь море?" },
      { role: "user" as const, text: "Да" },
    ];
    expect(storyConfirmation(lines, { ...prepare("Да"), intent: "continue" })).toBe(false);
  });
  it("rejects stale evidence after the child changes their mind", () => {
    expect(storyConfirmation([{ role: "user", text: "Не хочу, потом" }], prepare("Давай"))).toBe(
      false,
    );
  });
  it("verifies complete fragmented caller input, never a partial transcript", () => {
    const lines = [
      { role: "user" as const, text: "Давай. " },
      { role: "user" as const, text: "Про море" },
    ];
    expect(storyConfirmation(lines, prepare("Давай. Про море"))).toBe(true);
    expect(storyConfirmation(lines, prepare("Давай. "))).toBe(false);
  });
  it("rejects made-up or caller-owned offer references", () => {
    const lines = [
      { role: "assistant" as const, text: "Послушаем сказку?" },
      { role: "user" as const, text: "Хочу" },
    ];
    expect(storyConfirmation(lines, prepare("Хочу", [0]))).toBe(true);
    expect(storyConfirmation(lines, prepare("Хочу", [1]))).toBe(false);
    expect(storyConfirmation(lines, prepare("Хочу", [5]))).toBe(false);
  });
  it("never accepts empty consent", () => {
    expect(storyConfirmation([], prepare(""))).toBe(false);
  });
  it("never accepts a client-provided owner", () => {
    expect(
      storyRequestSchema.safeParse({
        requestId: "34fbe781-0905-4db0-a580-bf94e3fbe9f8",
        userId: "another-owner",
      }).success,
    ).toBe(false);
  });
  it("speaks only immutable scene prose, never the title", () => {
    expect(narrationText({ scenes: [{ text: "Петя открыл дверь." }] }, 0)).toBe(
      "Петя открыл дверь.",
    );
  });
});
