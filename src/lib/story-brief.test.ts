import { describe, expect, it } from "vitest";
import { decodeStoryRequest, encodeStoryRequest, prepareStoryBrief as realBrief } from "./story-brief";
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
  it("hands the author the scene played out aloud, in order, without the declined event", () => {
    const brief = prepareStoryBrief(
      [
        { role: "assistant", text: "Привет! Как твоё горло?" },
        { role: "user", text: "Уже не болит." },
        { role: "assistant", text: "На кухне под столом что-то гудит. Заглянешь или позовёшь папу?" },
        { role: "user", text: "Не хочу про кухню." },
        { role: "assistant", text: "В комнате на подоконник садится почтовый дрон. Откроешь окно или постучишь по стеклу?" },
        { role: "user", text: "Открою окно." },
        { role: "assistant", text: "Дрон влетает. Кого из своих друзей ты позвал бы?" },
        { role: "user", text: "Диму." },
        { role: "assistant", text: "Полетите на дроне к маяку или спуститесь по тросу в порт?" },
        { role: "user", text: "К маяку." },
      ],
      "Вы с Димой берётесь за поручни, и дрон отрывается от подоконника.",
      ["Двор остаётся внизу."],
      [],
      [4, 6, 8],
    );
    expect(brief.prologue).toEqual([
      { speaker: "sphere", text: "В комнате на подоконник садится почтовый дрон. Откроешь окно или постучишь по стеклу?" },
      { speaker: "child", text: "Открою окно." },
      { speaker: "sphere", text: "Дрон влетает. Кого из своих друзей ты позвал бы?" },
      { speaker: "child", text: "Диму." },
      { speaker: "sphere", text: "Полетите на дроне к маяку или спуститесь по тросу в порт?" },
      { speaker: "child", text: "К маяку." },
    ]);
    expect(decodeStoryRequest(encodeStoryRequest(brief)).brief).toEqual(brief);
  });
  it("records the interest and familiar place the evening opened with", () => {
    const lines = [
      { role: "assistant" as const, text: "На кухне что-то гудит. Заглянешь?" },
      { role: "user" as const, text: "Расскажи сказку про библиотеку.", final: true },
    ];
    const decision = {
      intent: "prepare" as const,
      ripe: false,
      confirmation: "Расскажи сказку про библиотеку.",
      offerTurns: [],
      handoff: "",
      waiting: [],
    };
    const brief = realBrief(lines, "", [], [], decision, "Антон", { interest: "Космос" });
    expect(brief.evening).toEqual({ interest: "Космос" });
    expect(decodeStoryRequest(encodeStoryRequest(brief)).brief?.evening).toEqual(brief.evening);
    // A request stored with the retired starting place still reads.
    const earlier = { ...brief, evening: { interest: "Космос", start: "кухня" } };
    expect(decodeStoryRequest(encodeStoryRequest(earlier)).brief?.evening).toEqual(earlier.evening);
    // Requests stored before this record still read.
    expect(realBrief(lines, "", [], [], decision).evening).toBeUndefined();
  });
  it("has no prologue when the child asked for a tale of his own", () => {
    const brief = prepareStoryBrief(
      [
        { role: "assistant", text: "На кухне что-то гудит. Заглянешь?" },
        { role: "user", text: "Расскажи сказку про библиотеку." },
      ],
      "",
    );
    expect(brief.prologue).toEqual([]);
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
  it("carries the one wonder decided before the road to the author unchanged, after his consent", () => {
    const lines = [
      { role: "assistant" as const, text: "Что в гараже самое интересное?" },
      { role: "user" as const, text: "Винтики крутить. Вот бы робота собрать." },
      { role: "assistant" as const, text: "Есть сказка как раз про робота. Рассказывать?" },
      { role: "user" as const, text: "Да" },
    ];
    const opening =
      "Устраивайся поудобнее и закрывай глаза. Представь: ты в гараже крутишь винтики, и вдруг…";
    const brief = realBrief(lines, opening, ["За верстаком что-то тихо звякнуло."], [], {
      intent: "prepare",
      confirmation: "Да",
      offerTurns: [0, 2],
      handoff: opening,
      waiting: [],
      wonder: { thing: " медный свисток ", move: "дунуть в него", effect: "всё железное вокруг замирает на месте", limit: "пока хватает одного выдоха" },
    });
    expect(brief.wonder?.thing).toBe("медный свисток");
    expect(brief.handoff).toBe(opening);
    expect(decodeStoryRequest(encodeStoryRequest(brief)).brief?.wonder).toEqual(brief.wonder);
    // A request stored before the find existed still reads.
    const legacy = JSON.parse(encodeStoryRequest(brief));
    delete legacy.brief.wonder;
    legacy.brief.heroThing = "отвёртка";
    expect(decodeStoryRequest(JSON.stringify(legacy)).brief?.wonder).toBeUndefined();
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
    // A question inside the tale's spoken opening is ordinary speech; only the handoff,
    // addressed to the child with the microphone closed, may not ask.
    expect(brief.waiting).toEqual([
      "Ты ещё не спишь?",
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
