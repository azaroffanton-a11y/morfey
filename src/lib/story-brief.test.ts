import { describe, expect, it } from "vitest";
import { decodeStoryRequest, encodeStoryRequest } from "./story-brief";
import { confirmedBrief as prepareStoryBrief } from "@/test/story-intent-fixture";

const soft =
  "Хорошо, сказка будет. Я начинаю собирать её по звёздочке. Устраивайся поудобнее под одеялом.";

describe("consent, chosen theme and a soft transition", () => {
  it("keeps the accepted proposal through the child's clarification", () => {
    const brief = prepareStoryBrief(
      [
        { role: "assistant", text: "Хочешь историю о необычном механизме, который вдруг оживает?" },
        { role: "user", text: " Ожи" },
        { role: "user", text: "вает и что" },
        {
          role: "assistant",
          text: " И начинает тихонько подсказывать путь. Хочешь, я расскажу такую сказку?",
        },
        { role: "user", text: " Давай" },
      ],
      soft,
      [],
      [],
      [0, 3],
    );
    expect(brief.acceptedOffer).toContain("необычном механизме");
    expect(decodeStoryRequest(encodeStoryRequest(brief)).brief).toEqual(brief);
  });
  it("does not carry a refused topic into a new generic offer", () => {
    const brief = prepareStoryBrief(
      [
        { role: "assistant", text: "Хочешь сказку про механизм?" },
        { role: "user", text: "Не хочу механизм." },
        { role: "assistant", text: "Хочешь другую сказку?" },
        { role: "user", text: "Да" },
      ],
      "",
      [],
      [],
      [2],
    );
    expect(brief.acceptedOffer).toBe("Хочешь другую сказку?");
  });
  it("a direct request overrides the previous offer", () => {
    const brief = prepareStoryBrief(
      [
        { role: "assistant", text: "Хочешь сказку про космос?" },
        { role: "user", text: "Расскажи сказку про библиотеку." },
      ],
      "",
    );
    expect(brief.acceptedOffer).toBe("");
    expect(brief.request).toBe("Расскажи сказку про библиотеку.");
  });
  it("tells the author which offer the child turned down, and nothing when it was accepted", () => {
    const lines = [
      { role: "assistant" as const, text: "Хочешь сказку про маленького кракена за шампунем?" },
      { role: "user" as const, text: "Ну нет, это по-детски. А можно с настоящей загадкой?" },
    ];
    expect(prepareStoryBrief(lines, "").answeredLine).toBe(
      "Хочешь сказку про маленького кракена за шампунем?",
    );
    const accepted = prepareStoryBrief(
      [lines[0]!, { role: "user", text: "Да, давай!" }],
      "",
      [],
      [],
      [0],
    );
    expect(accepted.answeredLine).toBe("");
    expect(accepted.acceptedOffer).toBe("Хочешь сказку про маленького кракена за шампунем?");
  });
  it("a refusal alone cannot create a story", () => {
    expect(() =>
      prepareStoryBrief(
        [
          { role: "assistant", text: "Хочешь сказку про космос?" },
          { role: "user", text: "Не хочу сегодня." },
        ],
        soft,
        [],
        [],
        [],
        "continue",
      ),
    ).toThrow("current confirmation");
  });
  it("stores the spoken transition and waiting reminders exactly", () => {
    const waiting = [
      "Я ещё думаю, сказка только просыпается.",
      "Ещё чуть-чуть, я подбираю самые тёплые слова.",
    ];
    const brief = prepareStoryBrief(
      [{ role: "user", text: "Расскажи сказку про маяк." }],
      soft,
      waiting,
    );
    expect(brief.handoff).toBe(soft);
    expect(brief.waiting).toEqual(waiting);
    expect(decodeStoryRequest(encodeStoryRequest(brief))).toEqual({
      confirmation: "Расскажи сказку про маяк.",
      brief,
    });
  });
  it("guards speech structure without rejecting vocabulary or deduplicating style", () => {
    const brief = prepareStoryBrief(
      [{ role: "user", text: "Расскажи сказку про маяк." }],
      "Ты готов слушать?",
      [
        "Ты ещё не спишь?",
        "<internal>Нельзя озвучивать.</internal>",
        "Я помню, как ты говорил про минуту рядом с папой.",
        "Вчерашняя фраза про лунный клубок сказки.",
      ],
      ["Вчерашняя фраза про лунный клубок сказки."],
    );
    expect(brief.handoff).toBe("");
    expect(brief.waiting).toEqual([
      "Я помню, как ты говорил про минуту рядом с папой.",
      "Вчерашняя фраза про лунный клубок сказки.",
    ]);
  });
  it("reads requests stored before the transition changed", () => {
    expect(decodeStoryRequest("Расскажи сказку.")).toEqual({
      confirmation: "Расскажи сказку.",
      brief: null,
    });
    const old = JSON.stringify({
      kind: "sphere_story_brief",
      version: 1,
      confirmation: "Да.",
      brief: {
        source: "confirmed_dialogue",
        request: "Да.",
        acceptedOffer: "Хочешь сказку?",
        direction: "Роботы",
        callerTurns: ["Да."],
        handoff: "Старый зачин.",
        openingImage: "Старый зачин.",
      },
    });
    expect(decodeStoryRequest(old).brief?.waiting).toEqual([]);
  });
  it("rejects a corrupted envelope before paid generation", () => {
    const brief = prepareStoryBrief([{ role: "user", text: "Расскажи сказку про маяк." }], "");
    const stored = JSON.parse(encodeStoryRequest(brief));
    stored.confirmation = "Не хочу.";
    expect(() => decodeStoryRequest(JSON.stringify(stored))).toThrow("Inconsistent");
  });
});
