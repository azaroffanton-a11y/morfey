import { describe, it, expect } from "vitest";
import { interestInTurn, storyInterestInTurn, mergeStory, storagePayload, storyWritingContext, storyShapeInTurn, STORY_SHAPES } from "./world-context";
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
  it("contains only real facts, interests, tonight's choice and told stories", () => {
    const world = createSeed();
    const context = storyWritingContext(world);
    expect(Object.keys(context).sort()).toEqual([
      "alreadyTold",
      "companionInterest",
      "currentStory",
      "neighbouringInterests",
      "newInterests",
      "reality",
      "storyInterest",
      "storyShape",
    ]);
    expect(context.alreadyTold.length).toBeLessThanOrEqual(6);
    expect(Object.keys(context.alreadyTold[0] ?? {})).toEqual(["title", "summary"]);
    expect(JSON.stringify(context)).not.toMatch(/characters|locations|artifacts|openThreads/u);
  });
  it("puts an interest named in tonight's conversation first and offers an older one beside it", () => {
    const world = createSeed();
    const interests = storyWritingContext(world).reality.interests;
    const fresh = interests.at(-1) ?? "";
    expect(interests.length).toBeGreaterThan(1);
    const context = storyWritingContext(world, null, [fresh, "не сохранено"]);
    expect(context.newInterests).toEqual([fresh]);
    expect(context.storyInterest).toBe(fresh);
    expect(context.companionInterest).not.toBe(fresh);
    expect(interests).toContain(context.companionInterest);
    expect(storyWritingContext(world).companionInterest).toBeNull();
  });
  it("takes story themes from interests in turn, never from facts", () => {
    const interests = ["Космос", "Динозавры", "Корабли"];
    expect([0, 1, 2, 3].map((told) => interestInTurn(interests, told))).toEqual([
      "Космос",
      "Динозавры",
      "Корабли",
      "Космос",
    ]);
    expect(interestInTurn([], 4)).toBeNull();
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
  it("gives the author the vector the evening opened with", () => {
    const world = createSeed();
    const brief = {
      ...prepareStoryBrief([{ role: "user", text: "Расскажи сказку." }], ""),
      evening: { interest: "Глубины океана", start: "кухня" },
    };
    expect(storyWritingContext(world, brief).storyInterest).toBe("Глубины океана");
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
  it("changing real-life places cannot change story interest vectors", () => {
    const world = createSeed();
    world.knowledge = [{ key: "place", category: "fact", text: "Есть дача", source: "parent", deleted: false }];
    const first = storyWritingContext(world);
    const next = storyWritingContext({ ...world, knowledge: [{ key: "place", category: "fact", text: "Занимается на хоккейной площадке", source: "parent", deleted: false }] });
    expect(first.reality.facts).not.toEqual(next.reality.facts);
    expect(first.storyInterest).toBe(next.storyInterest);
    expect(first.neighbouringInterests).toEqual(next.neighbouringInterests);
  });
  it("rotates every story form before repeating one, without changing reality", () => {
    const count = STORY_SHAPES.length;
    const forms = Array.from({ length: count }, (_, index) => storyShapeInTurn(index));
    expect(new Set(forms).size).toBe(count);
    expect(new Set(forms)).toEqual(new Set(STORY_SHAPES));
    expect(storyShapeInTurn(count)).toBe(storyShapeInTurn(0));
    const world = createSeed();
    const first = storyWritingContext(world);
    const next = storyWritingContext({ ...world, stories: [...world.stories, world.stories[0]].filter((story) => story !== undefined) });
    expect(next.storyShape).not.toBe(first.storyShape);
    expect(next.reality).toEqual(first.reality);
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
    expect(context.reality.interests).toEqual(["Морские глубины"]);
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
    expect(context.currentStory?.request).toBe(brief.request);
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

  it("gives the author the wonder's rule and the kind of trouble of earlier tales", () => {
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
    expect(context.currentStory?.rule).toBe("Подуешь на шарик — он светится.");
    expect(context.alreadyTold[0]).toEqual({
      title: first.title,
      summary: first.summary,
      conflictType: "поломка",
    });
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
