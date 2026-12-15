import { describe, expect, it } from "vitest";
import { effectBeats, EFFECT_BEAT_MS, sphereSpeechSpeed, sphereSpeechText } from "./voice-delivery";

const words = (text: string) => text.replace(/sil<\[\d+\]> /gu, "").replace(/\+/gu, "");
describe("bounded expressive speech, not rewritten stories", () => {
  it("gives a character a bounded 180ms entrance without replacing their words or voice", () => {
    const prose = "Он кивнул.\n— Пойдём! — сказал он.";
    const spoken = sphereSpeechText(prose, true);
    expect(spoken).toContain("sil<[180]> — Пойдём!");
    expect(words(spoken).replace(/\s+/gu, " ")).toBe(prose.replace(/\s+/gu, " "));
  });
  it("keeps dialogue and bridge at the unhurried 0.88 whatever the position", () => {
    expect(sphereSpeechSpeed(false, { scene: 6, sceneCount: 7 })).toBe(0.88);
  });
  it("reads the adventure at 0.88 and settles to 0.85 in the last two scenes", () => {
    for (const sceneCount of [6, 7, 8]) {
      expect(sphereSpeechSpeed(true, { scene: sceneCount - 3, sceneCount })).toBe(0.88);
      expect(sphereSpeechSpeed(true, { scene: sceneCount - 2, sceneCount })).toBe(0.85);
    }
  });
  it("adds 340 ms between ordinary story sentences and preserves every spoken word", () => {
    expect(sphereSpeechText("Маяк мигнул. Лёва кивнул.", true)).toBe(
      "Маяк мигнул. sil<[340]> Лёва кивнул.",
    );
  });
  it("uses 450 ms after a question or exclamation and 880 ms at a paragraph", () => {
    expect(
      sphereSpeechText("Кто там? Тише.\n\nДверь мастерской очень медленно открылась.", true),
    ).toBe("Кто там? sil<[450]> Тише.\n\nsil<[880]> Дверь мастерской очень медленно открылась.");
  });
  it("uses the same 340 ms between dialogue sentences", () => {
    expect(sphereSpeechText("Привет, Антоша. Я рядом.", false)).toBe(
      "Привет, Антоша. sil<[340]> Я рядом.",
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
      "Пришёл А. Петров. sil<[340]> Он сел.",
    );
  });
  it("bounds extra silence to 45 ms per word in a story scene", () => {
    const text = Array.from({ length: 30 }, () => "Фонарь ответил.").join(" ");
    const pauses = [...sphereSpeechText(text, true).matchAll(/sil<\[(\d+)\]>/gu)];
    expect(pauses.reduce((sum, match) => sum + Number(match[1]), 0)).toBeLessThanOrEqual(2700);
    expect(words(sphereSpeechText(text, true)).replace(/\s+/gu, " ")).toBe(text);
  });
  it("does not consume a valid scene's provider limit", () => {
    const text = `${"а".repeat(4994)}.\n\nДа.`;
    expect(sphereSpeechText(text, true)).toBe(text);
  });
  it("removes incoming provider silence commands instead of trusting unbounded waits", () => {
    expect(sphereSpeechText("Привет. sil<[7000]> Я здесь.", false)).toBe(
      "Привет.  sil<[340]> Я здесь.",
    );
  });
  it("uses identical directing for conversation, bridge and story", () => {
    const text = "Там тихо. Кто пришёл? Дверь открылась, но внутри никого не было.";
    expect(sphereSpeechText(text, false)).toBe(sphereSpeechText(text, true));
    expect(sphereSpeechText(text, true, { scene: 6, sceneCount: 7 })).toBe(
      sphereSpeechText(text, true),
    );
    expect(sphereSpeechText(text, true)).toContain(", sil<[140]> но");
  });
  it("closes hesitant ellipses for synthesis only and never strips questions", () => {
    expect(sphereSpeechText("Дверь открылась… Кто там?", true)).toBe(
      "Дверь открылась. sil<[340]> Кто там?",
    );
  });
  it("gives every answering sound a pause and none to a sound that lasts with the action", () => {
    expect(
      effectBeats([
        { anchor: "повернул ключ" },
        { anchor: "трижды постучал", count: 3 },
        { anchor: "зашагал по гравию", when: "at" },
      ]),
    ).toEqual([
      { anchor: "повернул ключ", ms: EFFECT_BEAT_MS },
      { anchor: "трижды постучал", ms: 1240 },
    ]);
  });
  it("keeps the pause for a sound even where ordinary pauses have run out", () => {
    const text = `${Array.from({ length: 80 }, () => "Да.").join(" ")} Он повернул ключ. Дверь открылась.`;
    expect(sphereSpeechText(text, true)).not.toContain("ключ. sil<");
    expect(
      sphereSpeechText(text, true, undefined, effectBeats([{ anchor: "повернул ключ" }])),
    ).toContain(`ключ. sil<[${EFFECT_BEAT_MS}]> Дверь`);
  });
});
