import { describe, expect, it } from "vitest";
import { speechPronunciation } from "./speech-pronunciation";
import { nameStressForms } from "./child-phonetics";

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
  it("stresses the listening child's own name in every case, only where it is a name", () => {
    const names = nameStressForms("Антон");
    expect(speechPronunciation("У Антоши и для Антона. — Антош, смотри!", names)).toBe(
      "У Ант+оши и для Ант+она. — Ант+ош, смотри!",
    );
    expect(speechPronunciation("Оля позвала Олю.", nameStressForms("Ольга"))).toBe(
      "+Оля позвала +Олю.",
    );
    // A common word spelled like a short name is not a name unless capitalised.
    expect(speechPronunciation("тёплый запах рома", nameStressForms("Роман"))).toBe(
      "тёплый запах рома",
    );
    expect(speechPronunciation("Антоши нет.")).toBe("Антоши нет.");
  });
});
