import { describe, expect, it } from "vitest";
import { speechPronunciation } from "./speech-pronunciation";

describe("conservative TTS-only pronunciation", () => {
  it("restores ё in unambiguous fairy-tale forms while retaining case", () => {
    expect(speechPronunciation("ЕЩЕ звезды, темный самолет и огонек.")).toBe(
      "ЕЩЁ звёзды, тёмный самолёт и огонёк.",
    );
  });
  it("never guesses the meaning of ambiguous homographs", () => {
    const text = "Все узнает: замок стоит у воды, кругом следы, берега видны.";
    expect(speechPronunciation(text)).toBe(text);
  });
  it("places the supported + before the stressed vowel in known forms", () => {
    expect(speechPronunciation("Позвонил своих красивее")).toBe("Позвон+ил сво+их крас+ивее");
  });
  it("retains existing ё and stress hints without doubling them", () => {
    expect(speechPronunciation("Ещё сво+их звёзд")).toBe("Ещё сво+их звёзд");
  });
});
