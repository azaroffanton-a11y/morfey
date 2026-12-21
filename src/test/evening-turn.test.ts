import { describe, expect, it, vi } from "vitest";
import { eveningTurn } from "../../scripts/experiments/evening-turn";
import type { StoryIntent } from "../lib/sphere-story";

const lines = [
  { role: "assistant" as const, text: "Хочешь сказку?" },
  { role: "user" as const, text: "Да" },
];
const consent: StoryIntent = {
  intent: "prepare", ripe: false, confirmation: "Да", offerTurns: [0],
  handoff: "Устраивайся поудобнее.", rule: "", waiting: [],
};

describe("test evening voice spending", () => {
  it("does not request a voice answer after verified consent", async () => {
    const respond = vi.fn(async () => "unheard story");
    const result = await eveningTurn(lines, async () => consent, respond);
    expect(result).toEqual({ decision: consent, answer: null });
    expect(respond).not.toHaveBeenCalled();
  });

  it("continues the voice after a continue decision", async () => {
    const order: string[] = [];
    const result = await eveningTurn(lines, async () => {
      order.push("assess");
      return { ...consent, intent: "continue" };
    }, async () => {
      order.push("voice");
      return "Продолжим разговор.";
    });
    expect(order).toEqual(["assess", "voice"]);
    expect(result.answer).toBe("Продолжим разговор.");
  });

  it("does not stop for a prepare decision citing another caller turn", async () => {
    const respond = vi.fn(async () => "Уточни, пожалуйста.");
    const result = await eveningTurn(lines, async () => ({ ...consent, confirmation: "Хочу" }), respond);
    expect(respond).toHaveBeenCalledOnce();
    expect(result.answer).toBe("Уточни, пожалуйста.");
  });
});