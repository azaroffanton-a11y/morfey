import { describe, expect, it } from "vitest";
import { decodeStoryRequest, encodeStoryRequest, prepareStoryBrief } from "./story-brief";
import { countWords } from "./storycraft";

describe("one grounded dialogue-to-story opening", () => {
  it("preserves the mechanism proposal through the child's clarification and a late acknowledgement", () => {
    const brief = prepareStoryBrief(
      [
        { role: "assistant", text: "Хочешь историю о необычном механизме, который вдруг оживает?" },
        { role: "user", text: " Ожи" },
        { role: "user", text: "вает и что" },
        {
          role: "assistant",
          text: " И начинает тихонько подсказывать путь туда, где можно найти что-то важное. Хочешь, я расскажу такую сказку?",
        },
        { role: "user", text: " Давай" },
        { role: "assistant", text: "Ммм... Сейчас..." },
      ],
      "",
      [],
      "actual-call",
    );
    expect(brief.acceptedOffer).toContain("необычном механизме");
    expect(brief.openingImage).toMatch(/механизм|изобрет|мастерск|конструкт/iu);
    expect(brief.openingImage).not.toMatch(/пристан|парус|лодоч/iu);
    expect(decodeStoryRequest(encodeStoryRequest(brief)).brief).toEqual(brief);
  });
  it("does not carry a refused mechanism into a new generic offer", () => {
    const brief = prepareStoryBrief(
      [
        { role: "assistant", text: "Хочешь сказку про механизм?" },
        { role: "user", text: "Не хочу механизм." },
        { role: "assistant", text: "Хочешь другую сказку?" },
        { role: "user", text: "Да" },
      ],
      "",
      [],
      "refused",
      { interests: ["Роботы"] },
    );
    expect(brief.acceptedOffer).toBe("Хочешь другую сказку?");
    expect(brief.openingImage).toMatch(/робот/iu);
  });
  it("a current direct space request overrides both the mechanism branch and robot interests", () => {
    const brief = prepareStoryBrief(
      [
        { role: "assistant", text: "Хочешь сказку про механизм?" },
        { role: "user", text: "Расскажи сказку про космос." },
      ],
      "",
      [],
      "override",
      { interests: ["Роботы"] },
    );
    expect(brief.acceptedOffer).toBe("");
    expect(brief.openingImage).toMatch(/звёзд|космос|космич|лун|планет/iu);
    expect(brief.openingImage).not.toMatch(/робот/iu);
  });
  it("uses active interests for an accepted quiet-adventure offer instead of an unrelated boat", () => {
    const brief = prepareStoryBrief(
      [
        { role: "assistant", text: "Хочешь сказку о тихом приключении, где герой набирается сил?" },
        { role: "user", text: "Да" },
      ],
      "",
      [],
      "actual-quiet",
      { interests: ["Роботы"] },
    );
    expect(brief.openingImage).toMatch(/робот/iu);
    expect(brief.openingImage).not.toMatch(/пристан|парус|лодоч/iu);
  });
  it("an unpunctuated refusal followed by a new request uses the new theme", () => {
    const brief = prepareStoryBrief(
      [
        {
          role: "user",
          text: "Сегодня не хочу космос Расскажи пожалуйста сказку про морской маяк",
        },
      ],
      "",
      [],
      "mixed",
    );
    expect(brief.openingImage).toMatch(/маяк/iu);
    expect(brief.openingImage).not.toMatch(/корабля|Земля/u);
  });
  it("uses the accepted lighthouse offer for both fallback and durable story brief", () => {
    const brief = prepareStoryBrief(
      [
        { role: "assistant", text: "Хочешь сказку про морской маяк?" },
        { role: "user", text: "Да." },
      ],
      "",
      [],
      "call",
    );
    expect(brief.acceptedOffer).toBe("Хочешь сказку про морской маяк?");
    expect(brief.handoff).toMatch(/маяк/iu);
    expect(brief.handoff).toContain(brief.openingImage);
    expect(decodeStoryRequest(encodeStoryRequest(brief))).toEqual({ confirmation: "Да.", brief });
  });
  it("a direct library request overrides the previous space offer", () => {
    const brief = prepareStoryBrief(
      [
        { role: "assistant", text: "Хочешь сказку про космос?" },
        { role: "user", text: "Расскажи сказку про библиотеку." },
      ],
      "",
      [],
      "direct",
    );
    expect(brief.acceptedOffer).toBe("");
    expect(brief.request).toBe("Расскажи сказку про библиотеку.");
    expect(brief.openingImage).toMatch(/книг|библиотек/iu);
    expect(brief.handoff).not.toMatch(/кораб|космос|звёзд/iu);
  });
  it("a refusal alone cannot create a story or an opening", () => {
    expect(() =>
      prepareStoryBrief(
        [
          { role: "assistant", text: "Хочешь сказку про космос?" },
          { role: "user", text: "Не хочу сегодня." },
        ],
        "",
        [],
        "refusal",
      ),
    ).toThrow("current confirmation");
  });
  it("preserves today's refusal as dialogue while adopting the new accepted topic", () => {
    const brief = prepareStoryBrief(
      [
        { role: "assistant", text: "Хочешь сказку про космос?" },
        { role: "user", text: "Сегодня не хочу космос." },
        { role: "assistant", text: "Хочешь сказку про библиотеку или морской маяк?" },
        { role: "user", text: "Расскажи сказку про маяк." },
      ],
      "",
      [],
      "new",
    );
    expect(brief.callerTurns).toContain("Сегодня не хочу космос.");
    expect(brief.openingImage).toMatch(/маяк/iu);
  });
  it("retains legacy consent without manufacturing a retrospective handoff", () => {
    expect(decodeStoryRequest("Расскажи сказку.")).toEqual({
      confirmation: "Расскажи сказку.",
      brief: null,
    });
  });
  it("rejects a corrupted envelope before paid generation", () => {
    const brief = prepareStoryBrief(
      [{ role: "user", text: "Расскажи сказку про маяк." }],
      "",
      [],
      "stored",
    );
    const stored = JSON.parse(encodeStoryRequest(brief));
    stored.confirmation = "Не хочу.";
    expect(() => decodeStoryRequest(JSON.stringify(stored))).toThrow("Inconsistent");
  });
  it("thematic fallbacks stay within 45–60 spoken words", () => {
    for (const topic of [
      "маяк",
      "космос",
      "лес",
      "поезд",
      "библиотеку",
      "чердак",
      "кристаллы",
      "мастерскую",
    ]) {
      for (let seed = 0; seed < 40; seed++) {
        const brief = prepareStoryBrief(
          [{ role: "user", text: `Расскажи сказку про ${topic}.` }],
          "",
          [],
          String(seed),
        );
        expect(countWords(brief.handoff)).toBeGreaterThanOrEqual(45);
        expect(countWords(brief.handoff)).toBeLessThanOrEqual(60);
      }
    }
  });
});
