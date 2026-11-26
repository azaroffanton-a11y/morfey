import { describe, expect, it } from "vitest";
import { cleanSpeechHesitations } from "./speech-cleanup";

describe("spoken hesitation cleanup", () => {
  it("removes artificial humming and hesitation without changing real words", () => {
    for (const sound of ["М-м-м…", "Ммм...", "М м м", "Хм-м!", "Э-э…", "Хм."])
      expect(cleanSpeechHesitations(`${sound} Дверь открылась.`)).toBe("Дверь открылась.");
    expect(cleanSpeechHesitations("Мама и Эмма нашли механизм.")).toBe(
      "Мама и Эмма нашли механизм.",
    );
    expect(cleanSpeechHesitations("Ммм...")).toBe("");
  });
});

describe("empty openers", () => {
  it("drops a leading «О,» but keeps the preposition and real words", () => {
    expect(cleanSpeechHesitations("О, как интересно! Ох, вот это да.")).toBe(
      "Как интересно! Вот это да.",
    );
    expect(cleanSpeechHesitations("О! Пульт от машинки.")).toBe("Пульт от машинки.");
    expect(cleanSpeechHesitations("О чём ты думаешь? Он ответил: о, да.")).toBe(
      "О чём ты думаешь? Он ответил: о, да.",
    );
    expect(cleanSpeechHesitations("Оля пришла. Окно открыто.")).toBe("Оля пришла. Окно открыто.");
  });
});
