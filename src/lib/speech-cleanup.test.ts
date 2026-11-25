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
