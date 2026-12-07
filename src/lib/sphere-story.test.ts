import { describe, expect, it } from "vitest";
import {
  narrationText,
  dialogueTurns,
  storyIntentSchema,
  storyConfirmation,
  storyRequestSchema,
  type StoryIntent,
} from "./sphere-story";

const prepare = (confirmation: string, offerTurns: number[] = []): StoryIntent => ({
  wonder: { thing: "", move: "", effect: "", limit: "" },
  rule: "",
  intent: "prepare",
  ripe: false,
  confirmation,
  offerTurns,
  handoff: "",
  waiting: [],
});
describe("semantic story evidence", () => {
  it("accepts an intent without wonder without inserting empty fields", () => {
    const { wonder: _wonder, ...input } = prepare("Да", [0]);
    const decision = storyIntentSchema.parse(input);
    expect(decision).not.toHaveProperty("wonder");
    expect(storyConfirmation([
      { role: "assistant", text: "Хочешь сказку?" },
      { role: "user", text: "Да" },
    ], decision)).toBe(true);
  });
  it("still validates wonder when an earlier decision includes it", () => {
    expect(storyIntentSchema.parse(prepare("Да")).wonder).toEqual({
      thing: "", move: "", effect: "", limit: "",
    });
    expect(storyIntentSchema.safeParse({ ...prepare("Да"), wonder: { thing: "ключ" } }).success).toBe(false);
  });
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
  it("accepts consent to a long offer that arrived word by word", () => {
    const offer = Array.from({ length: 53 }, (_, i) => ` слово${i}`);
    const turns = dialogueTurns([
      { role: "user", text: " Давай" },
      ...offer.map((text) => ({ role: "assistant" as const, text })),
      { role: "user", text: " Хо" },
      { role: "user", text: "чу" },
    ]);
    expect(turns).toHaveLength(3);
    expect(turns[2]).toEqual({ role: "user", text: "Хочу" });
    const decision = storyIntentSchema.parse({ ...prepare("Хочу", [1]) });
    expect(storyConfirmation(turns, decision)).toBe(true);
    // Even a decision citing many replies is judged by evidence, not by a count.
    const many = storyIntentSchema.parse(prepare("Хочу", Array(40).fill(1)));
    expect(storyConfirmation(turns, many)).toBe(true);
    expect(storyConfirmation(turns, prepare("Хочу", [2]))).toBe(false);
  });
});
