import { describe, expect, it } from "vitest";
import { sphereSpeechSpeed, sphereSpeechText } from "./voice-delivery";

describe("bounded expressive speech, not rewritten stories", () => {
  it("uses 0.96 for dialogue even when a scene position is present", () => {
    expect(sphereSpeechSpeed(false, { scene: 6, sceneCount: 7 })).toBe(0.96);
  });
  it("uses 0.92 during the adventure and 0.89 for the last two scenes of any supported length", () => {
    for (const sceneCount of [6, 7, 8]) {
      expect(sphereSpeechSpeed(true, { scene: 0, sceneCount })).toBe(0.92);
      expect(sphereSpeechSpeed(true, { scene: sceneCount - 3, sceneCount })).toBe(0.92);
      expect(sphereSpeechSpeed(true, { scene: sceneCount - 2, sceneCount })).toBe(0.89);
      expect(sphereSpeechSpeed(true, { scene: sceneCount - 1, sceneCount })).toBe(0.89);
    }
    expect(sphereSpeechSpeed(true)).toBe(0.92);
    expect(sphereSpeechSpeed(true, { scene: 7, sceneCount: 7 })).toBe(0.92);
  });
  it("adds only internal 350ms breathing spaces and preserves every spoken word", () => {
    const prose = "Маяк мигнул.\n\n— Ты тоже это видел?\n\nЛёва кивнул.";
    const spoken = sphereSpeechText(prose, true);
    expect(spoken.match(/sil<\[350\]>/gu)).toHaveLength(2);
    expect(spoken.replace(/sil<\[\d+\]> /gu, "")).toBe(prose);
    expect(spoken.startsWith("sil")).toBe(false);
    expect(spoken.endsWith("> ")).toBe(false);
  });
  it("bounds extra internal silence to 2000ms rather than interrupting every sentence", () => {
    const text = Array.from({ length: 20 }, () => "Фонарь ответил.").join("\n\n");
    const pauses = [...sphereSpeechText(text, true).matchAll(/sil<\[(\d+)\]>/gu)];
    expect(pauses).toHaveLength(5);
    expect(pauses.reduce((sum, match) => sum + Number(match[1]), 0)).toBe(1750);
  });
  it("uses slightly longer internal pauses, not quieter words, in the settling scenes", () => {
    const text = "Корабль уснул.\n\nМоре стихло.";
    expect(sphereSpeechText(text, true, { scene: 6, sceneCount: 7 })).toBe(
      "Корабль уснул.\n\nsil<[450]> Море стихло.",
    );
  });
  it("does not pause at an unfinished line wrap or consume a valid scene's provider limit", () => {
    expect(sphereSpeechText("Маяк\n\nподмигнул.", true)).toBe("Маяк\n\nподмигнул.");
    const text = `${"а".repeat(4994)}.\n\nДа.`;
    expect(text.length).toBe(5000);
    expect(sphereSpeechText(text, true)).toBe(text);
  });
  it("removes incoming provider silence commands instead of trusting unbounded waits", () => {
    expect(sphereSpeechText("Привет. sil<[7000]> Я здесь.", false)).toBe("Привет.  Я здесь.");
  });
});
