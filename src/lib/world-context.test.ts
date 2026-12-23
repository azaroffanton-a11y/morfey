import { describe, it, expect } from "vitest";
import { storyInterestInTurn, mergeStory, storagePayload, storyWritingContext } from "./world-context";
import { confirmedBrief as prepareStoryBrief } from "@/test/story-intent-fixture";
import { createDemoWorld as createSeed } from "@/test/demo-world";
import { COOLDOWN_MS } from "./cooldown";
import type { GeneratedStory } from "./story-generation";
import { decodeStoryRequest, encodeStoryRequest, prepareStoryBrief as briefFromDecision } from "./story-brief";

const generated: GeneratedStory = {
  title: "Маяк",
  summary: "Новая земля",
  genre: "adventure",
  mood: "wonder",
  art: "sea",
  scenes: [{ title: "Берег", text: "Волна.", sfx: "" }],
};
describe("story writing context", () => {
  it.each([
    {
      label: "accepted invitation",
      lines: [
        { role: "assistant" as const, text: "Мастерская с пинцетами и лупами. Рассказать?" },
        { role: "user" as const, text: "Да" },
      ],
      offerTurns: [0],
      direction: "Приключение в мастерской роботов",
    },
    {
      label: "child's own dream",
      lines: [
        { role: "assistant" as const, text: "Хочешь сказку про часы?" },
        { role: "user" as const, text: "Хочу летать вместе с Тимой." },
      ],
      offerTurns: [],
      direction: "Полёт вместе с Тимой",
    },
    {
      label: "own request after refusal",
      lines: [
        { role: "assistant" as const, text: "Хочешь сказку про часы?" },
        { role: "user" as const, text: "Нет, не хочу часы." },
        { role: "assistant" as const, text: "А какую хочешь?" },
        { role: "user" as const, text: "Просто сказку на сон." },
      ],
      offerTurns: [],
      direction: "Спокойная сказка на сон",
    },
  ])("passes only direction and the same bridge for $label, retaining personalization", ({ lines, offerTurns, direction }) => {
    const world = createSeed();
    const bridge = "Устраивайся поудобнее. Сейчас начнётся приключение.";
    const confirmation = lines.at(-1)!.text;
    const brief = briefFromDecision(lines, bridge, [], [], {
      intent: "prepare", confirmation, offerTurns, direction, handoff: bridge,
    });
    const legacy = { ...brief };
    delete legacy.direction;
    const a = storyWritingContext(world, legacy);
    for (const stored of [brief, decodeStoryRequest(encodeStoryRequest(brief)).brief]) {
      const b = storyWritingContext(world, stored);
      expect(b.currentStory).toEqual({ direction, spokenBridge: [bridge] });
      expect(b.reality).toEqual(a.reality);
    }
    expect(brief.request).toBe(confirmation);
    expect(brief.callerTurns).toContain(confirmation);
  });
  it("keeps a refusal from starting a tale even if direction is present", () => {
    expect(() => briefFromDecision(
      [{ role: "user", text: "Нет" }], "", [], [],
      { intent: "continue", confirmation: "Нет", offerTurns: [], direction: "", handoff: "" },
    )).toThrow("current confirmation");
  });
  it("gives the author tonight's talk and real life, without earlier tales or interests", () => {
    const world = createSeed();
    const first = world.stories[0];
    if (!first) throw new Error("seed has no stories");
    const summary = "Герой выходит из сада и попадает в затопленную башню по реке. Он пересекает ущелье по нити, находит путь в лабиринте и разгадывает эхо. Найденная ракушка отводит воду, и герой направляет её поток к затвору. Он возвращается домой с ракушкой как памятным сувениром.";
    world.stories = Array.from({ length: 8 }, (_, index) => ({
      ...first,
      title: `Сказка ${index}`,
      summary: `${summary} ${index}`,
    }));
    const context = storyWritingContext(world);
    expect(Object.keys(context).sort()).toEqual(["currentStory", "reality"]);
    expect(Object.keys(context.reality).sort()).toEqual(["facts", "identity", "removed"]);
    expect(JSON.stringify(context)).not.toContain("затопленную башню");
    expect(JSON.stringify(context)).not.toMatch(/characters|locations|artifacts|openThreads/u);
  });
  it("opens every evening with one of the child's own interests, in turn", () => {
    const child = { name: "Антон", age: 7 };
    const interests = ["Хоккей", "Космос"];
    expect(storyInterestInTurn(interests, child, 0)).toBe("Хоккей");
    expect(storyInterestInTurn(interests, child, 1)).toBe("Космос");
    expect(storyInterestInTurn(interests, child, 2)).toBe("Хоккей");
    for (let told = 0; told < 40; told += 1)
      expect(["Хоккей"]).toContain(storyInterestInTurn(["Хоккей"], child, told));
  });
  it("keeps the interests that led the last three evenings out of tonight's vector", () => {
    const child = { name: "Антон", age: 7 };
    const interests = ["Хоккей", "Космос", "Роботы", "Поезда", "Динозавры"];
    // Newest first, as recorded with the evenings' requests.
    expect(storyInterestInTurn(interests, child, 0, ["Хоккей", "Космос", "Роботы"])).toBe("Поезда");
    expect(storyInterestInTurn(interests, child, 1, ["Космос", null, "Роботы"])).toBe("Поезда");
    // Only the last three count.
    expect(storyInterestInTurn(interests, child, 0, ["Космос", "Роботы", "Поезда", "Хоккей"])).toBe(
      "Хоккей",
    );
  });
  it("returns the interest that led longest ago when all led the last three evenings", () => {
    const child = { name: "Антон", age: 7 };
    expect(storyInterestInTurn(["Хоккей", "Космос"], child, 5, ["Космос", "Хоккей", "Космос"])).toBe(
      "Хоккей",
    );
    expect(
      storyInterestInTurn(["Хоккей", "Космос", "Роботы"], child, 0, ["Хоккей", "Роботы", "Космос"]),
    ).toBe("Космос");
    // Never a neighbouring world in place of his own interest.
    expect(storyInterestInTurn(["Хоккей"], child, 3, ["Хоккей", "Хоккей", "Хоккей"])).toBe("Хоккей");
  });
  it("leads with a neighbouring world only while the child has no interests", () => {
    const child = { name: "Антон", age: 7 };
    const turns = Array.from({ length: 40 }, (_, told) => storyInterestInTurn([], child, told));
    turns.forEach((vector, told) => {
      expect(vector).toBeTruthy();
      expect(turns.slice(Math.max(0, told - 3), told)).not.toContain(vector);
    });
  });
  it("never returns to an interest within the next three tales when there are four", () => {
    const child = { name: "Антон", age: 7 };
    const interests = ["Хоккей", "Космос", "Роботы", "Поезда"];
    const turns = Array.from({ length: 40 }, (_, told) => storyInterestInTurn(interests, child, told));
    turns.forEach((vector, told) =>
      expect(turns.slice(Math.max(0, told - 3), told)).not.toContain(vector),
    );
  });
  it("changing real-life places changes the guard only", () => {
    const world = createSeed();
    world.knowledge = [{ key: "place", category: "fact", text: "Есть дача", source: "parent", deleted: false }];
    const first = storyWritingContext(world);
    const next = storyWritingContext({ ...world, knowledge: [{ key: "place", category: "fact", text: "Занимается на хоккейной площадке", source: "parent", deleted: false }] });
    expect(first.reality.facts).not.toEqual(next.reality.facts);
  });
  it("does not promote interests into household facts", () => {
    const world = createSeed();
    world.child = {
      name: "Лёва",
      age: 8,
      character: "",
      hobbies: "Морские глубины",
      favorites: "",
    };
    world.knowledge = [];
    const context = storyWritingContext(world);
    expect(context.reality.facts).toEqual(["Лёва", "8 лет"]);
    expect(JSON.stringify(context)).not.toContain("Морские глубины");
  });
  it("keeps dog absence and scooter ownership exact despite a fictional story request", () => {
    const world = createSeed();
    world.child = { name: "Лёва", age: 8, character: "", hobbies: "", favorites: "" };
    world.knowledge = [
      {
        key: "no-dog",
        category: "fact",
        text: "У нас нет собаки.",
        source: "parent",
        deleted: false,
      },
      {
        key: "scooter",
        category: "fact",
        text: "У меня самокат.",
        source: "voice",
        deleted: false,
      },
    ];
    const brief = prepareStoryBrief(
      [{ role: "user", text: "Расскажи сказку про волшебную собаку и велосипед." }],
      "",
    );
    const context = storyWritingContext(world, brief);
    expect(context.reality.facts).toEqual([
      "Лёва",
      "8 лет",
      "У нас нет собаки.",
      "У меня самокат.",
    ]);
    expect(context.currentStory).toHaveProperty("request", brief.request);
  });
  it("gives the writer the played-out scene and the spoken road so the tale continues from them", () => {
    const lines = [
      { role: "assistant" as const, text: "На подоконник садится дрон. Откроешь окно или постучишь?" },
      { role: "user" as const, text: "Открою." },
      { role: "assistant" as const, text: "Полетите к маяку или в порт?" },
      { role: "user" as const, text: "К маяку." },
    ];
    const brief = prepareStoryBrief(lines, "Дрон отрывается от подоконника.", ["Двор остаётся внизу."], [], [0, 2]);
    const current = storyWritingContext(createSeed(), brief).currentStory;
    expect(current).toMatchObject({
      prologue: brief.prologue,
      spokenBridge: ["Дрон отрывается от подоконника.", "Двор остаётся внизу."],
    });
    expect(current).not.toHaveProperty("acceptedOffer");
    expect(current).not.toHaveProperty("rule");
    expect(brief.prologue).toHaveLength(4);
  });

  it("keeps the retired wonder rule from the author and names the trouble of earlier tales", () => {
    const lines = [
      { role: "assistant" as const, text: "Хочешь сказку про шарик?" },
      { role: "user" as const, text: "Да" },
    ];
    const brief = briefFromDecision(lines, "Закрывай глаза.", ["Жил-был мальчик."], [], {
      intent: "prepare",
      confirmation: "Да",
      offerTurns: [0],
      handoff: "Закрывай глаза.",
      rule: "Подуешь на шарик — он светится.",
      waiting: ["Жил-был мальчик."],
    });
    const seed = createSeed();
    const first = seed.stories[0];
    if (!first) throw new Error("seed has no stories");
    const world = { ...seed, stories: [{ ...first, conflictType: "поломка" }, ...seed.stories.slice(1)] };
    const context = storyWritingContext(world, brief);
    expect(brief.rule).toBe("");
    expect(context.currentStory).not.toHaveProperty("rule");
    expect(JSON.stringify(context)).not.toContain("поломка");
  });
  it("gives the writer any confirmed relative, not a default one", () => {
    const world = createSeed();
    world.child = { name: "Мира", age: 9, character: "", hobbies: "", favorites: "" };
    world.knowledge = [
      { key: "gran", category: "fact", text: "Живёт с бабушкой", source: "parent", deleted: false },
    ];
    const text = JSON.stringify(storyWritingContext(world).reality);
    expect(text).toContain("Живёт с бабушкой");
    expect(text).not.toMatch(/пап|мам|дедушк/iu);
  });
  it("does not restore a deleted household habit from the original profile", () => {
    const world = createSeed();
    world.child = {
      name: "Лёва",
      age: 8,
      character: "",
      hobbies: "",
      favorites: "",
      habits: "Ждёт маму у окна",
    };
    world.knowledge = [
      {
        key: "child:habits:0",
        category: "fact",
        text: "Ждёт маму у окна",
        source: "parent",
        deleted: true,
      },
    ];
    const context = storyWritingContext(world);
    expect(context.reality.facts).toEqual(["Лёва", "8 лет"]);
    expect(context.reality.removed).toEqual(["Ждёт маму у окна"]);
  });
  it("passes the complete spoken bridge when the child requests their own theme without accepting an offer", () => {
    const brief = prepareStoryBrief(
      [
        { role: "assistant", text: "Хочешь сказку про загадочный механизм?" },
        { role: "user", text: "Давай про робота!" },
      ],
      "У двери стоял робот с открытой дверцей на груди.",
      ["Ключик повернулся.", "Робот шагнул за порог."],
    );
    expect(brief.prologue).toEqual([]);
    // Exercise the persisted request path as well as the immediate context.
    for (const request of [brief, decodeStoryRequest(encodeStoryRequest(brief)).brief]) {
      expect(storyWritingContext(createSeed(), request).currentStory).toMatchObject({
        request: "Давай про робота!",
        acceptedOffer: "",
        answeredLine: "Хочешь сказку про загадочный механизм?",
        callerTurns: ["Давай про робота!"],
        spokenBridge: [
          "У двери стоял робот с открытой дверцей на груди.",
          "Ключик повернулся.",
          "Робот шагнул за порог.",
        ],
      });
    }
  });
  it("gives the author the accepted invitation without the rest of the talk", () => {
    const brief = prepareStoryBrief(
      [
        { role: "user", text: "Три кнопки и пружинка" },
        { role: "assistant", text: "Рассказать сказку про фонарик и тайную карту?" },
        { role: "user", text: "Да" },
      ],
      "",
      [],
      [],
      [1],
    );
    const story = storyWritingContext(createSeed(), brief).currentStory;
    expect(story).not.toHaveProperty("callerTurns");
    expect(JSON.stringify(story)).not.toContain("пружинка");
    expect(JSON.stringify(story)).toContain("тайную карту");
  });
  it("keeps a legacy accepted offer when there is no spoken bridge", () => {
    const brief = {
      ...prepareStoryBrief([{ role: "user", text: "Расскажи сказку про маяк." }], ""),
      acceptedOffer: "Сказка про маяк",
    };
    expect(storyWritingContext(createSeed(), brief).currentStory).toMatchObject({
      acceptedOffer: "Сказка про маяк",
      spokenBridge: [],
    });
  });
  it("temporarily passes zero hours to the server lock", () => {
    expect(COOLDOWN_MS).toBe(0);
  });
  it("saves a new story without creating any fictional-world records", () => {
    const world = createSeed();
    const { next, storyId } = mergeStory(world, generated);
    expect(next.stories[0]?.id).toBe(storyId);
    expect(next.stories).toHaveLength(world.stories.length + 1);
    const payload = storagePayload(next);
    expect(payload.characters).toEqual([]);
    expect(payload.locations).toEqual([]);
    expect(payload.artifacts).toEqual([]);
    expect(payload.memory).toEqual([]);
    expect(payload.stories[0]?.characterIds).toEqual([]);
  });
});

describe("notes given to the story author", () => {
  it("carry today's date and their age, so an awaited day is not told as still ahead", async () => {
    const { datedStoryNotes } = await import("./world-context");
    const now = Date.parse("2026-11-30T19:00:00Z");
    const dated = datedStoryNotes(
      [{ date: "2026-11-29T18:00:00Z", statement: "Завтра идёт в кукольный театр" }],
      [{ date: "2026-11-27T19:00:00Z", statements: "Строил дорогу" }],
      now,
    );
    expect(dated.today).toBe("2026-11-30");
    expect(dated.parentNotes[0]?.daysAgo).toBe(1);
    expect(dated.voiceNotes[0]?.daysAgo).toBe(3);
  });
});
