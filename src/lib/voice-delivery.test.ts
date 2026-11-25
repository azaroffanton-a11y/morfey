import { describe, expect, it } from "vitest";
import { sphereSpeechSpeed, sphereSpeechText } from "./voice-delivery";

const words = (text: string) => text.replace(/sil<\[\d+\]> /gu, "").replace(/\+/gu, "");
describe("bounded expressive speech, not rewritten stories", () => {
  it("uses 0.99 for dialogue even when a scene position is present", () => {
    expect(sphereSpeechSpeed(false, { scene: 6, sceneCount: 7 })).toBe(0.99);
  });
  it("uses 0.93 during the adventure and 0.88 for the last two scenes", () => {
    for (const sceneCount of [6, 7, 8]) {
      expect(sphereSpeechSpeed(true, { scene: sceneCount - 3, sceneCount })).toBe(0.93);
      expect(sphereSpeechSpeed(true, { scene: sceneCount - 2, sceneCount })).toBe(0.88);
    }
  });
  it("adds 320 ms between ordinary story sentences and preserves every spoken word", () => {
    expect(sphereSpeechText("Маяк мигнул. Лёва кивнул.", true)).toBe(
      "Маяк мигнул. sil<[320]> Лёва кивнул.",
    );
  });
  it("uses 450 ms after a question or exclamation and 600 ms at a paragraph", () => {
    expect(
      sphereSpeechText("Кто там? Тише.\n\nДверь мастерской очень медленно открылась.", true),
    ).toBe("Кто там? sil<[450]> Тише.\n\nsil<[600]> Дверь мастерской очень медленно открылась.");
  });
  it("uses 250 ms between dialogue sentences", () => {
    expect(sphereSpeechText("Привет, Антоша. Я рядом.", false)).toBe(
      "Привет, Антоша. sil<[250]> Я рядом.",
    );
  });
  it("does not separate direct speech from its author attribution", () => {
    expect(sphereSpeechText("— Пойдём! — шепнул он.", true)).toBe("— Пойдём! — шепнул он.");
  });
  it("adds ё only to unambiguous forms and leaves все unchanged", () => {
    const spoken = sphereSpeechText("Еще темный огонек. Все пошли.", true);
    expect(spoken).toContain("Ещё тёмный огонёк.");
    expect(spoken).toContain("Все пошли.");
  });
  it("marks stress in своих without changing the prose words", () => {
    expect(sphereSpeechText("Он ждал своих друзей.", true)).toBe("Он ждал сво+их друзей.");
  });
  it("does not pause after initials or numbered abbreviations", () => {
    expect(sphereSpeechText("Пришёл А. Петров. Он сел.", true)).toBe(
      "Пришёл А. Петров. sil<[320]> Он сел.",
    );
  });
  it("bounds extra silence to 40 ms per word in a story scene", () => {
    const text = Array.from({ length: 30 }, () => "Фонарь ответил.").join(" ");
    const pauses = [...sphereSpeechText(text, true).matchAll(/sil<\[(\d+)\]>/gu)];
    expect(pauses.reduce((sum, match) => sum + Number(match[1]), 0)).toBeLessThanOrEqual(2400);
    expect(words(sphereSpeechText(text, true)).replace(/\s+/gu, " ")).toBe(text);
  });
  it("does not consume a valid scene's provider limit", () => {
    const text = `${"а".repeat(4994)}.\n\nДа.`;
    expect(sphereSpeechText(text, true)).toBe(text);
  });
  it("removes incoming provider silence commands instead of trusting unbounded waits", () => {
    expect(sphereSpeechText("Привет. sil<[7000]> Я здесь.", false)).toBe(
      "Привет.  sil<[250]> Я здесь.",
    );
  });
});
