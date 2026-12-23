import { describe, expect, it } from "vitest";
import {
  daysAgo,
  SPHERE_OPENING,
  OPENING_COMMAND_BYTES,
  OPENING_FROM_BRIEF,
  sphereOpening,
  interruptsReply,
  conversationDirection,
  curiosityVectors,
  contrastVector,
  contrastInterestDomains,
  STORY_OFFER_MIN_TURNS,
  INVITE_STEP_NOTE,
  CHILD_QUIET_NUDGE,
  UNANSWERED_TURN_NUDGE,
  QUIET_CONTINUATIONS,
  quietContinuationDue,
  callerQuiet,
  STORY_OFFER_TURNS,
  storyOfferDue,
  storyHandoff,
  storyWaitingLines,
} from "./child-conversation";

describe("conversation diversity and story bridge", () => {
  it("names tonight's way, the leading interest and spare themes, and leaves judging repeats to the voice model", () => {
    const direction = conversationDirection("seed", { name: "Антон", age: 7 });
    expect(direction).toContain("storyInterest");
    expect(direction).toContain("recentDialogue");
    for (const world of curiosityVectors("seed", { name: "Антон", age: 7 }))
      expect(direction).toContain(world.theme);
  });
  it("suggests neighbouring worlds suited to the child's own age", () => {
    const seeds = Array.from({ length: 40 }, (_, i) => `call-${i}`);
    const worlds = (age: number, name = "Антон") =>
      new Set(seeds.flatMap((seed) => curiosityVectors(seed, { name, age }).map((v) => v.id)));
    const little = worlds(4);
    const seven = worlds(7);
    const older = worlds(11);
    expect(little.has("big-machines")).toBe(true);
    expect(little.has("investigation")).toBe(false);
    expect(little.has("lost-cities")).toBe(false);
    expect(seven.has("lost-cities")).toBe(true);
    expect(seven.has("elements")).toBe(true);
    expect(seven.has("rare-craft")).toBe(true);
    expect(seven.has("trails")).toBe(true);
    expect(seven.has("animal-homes")).toBe(false);
    expect(older.has("investigation")).toBe(true);
    expect(older.has("water-ice")).toBe(false);
    // Three distinct worlds a call, and the whole suited pool comes round.
    for (const seed of seeds)
      expect(new Set(curiosityVectors(seed, { name: "Антон", age: 7 }).map((v) => v.id)).size).toBe(3);
    expect(seven.size).toBeGreaterThanOrEqual(10);
  });
  it("offers every world suited to the age to any child, whatever the name", () => {
    const seeds = Array.from({ length: 40 }, (_, i) => `call-${i}`);
    const worlds = (name: string) =>
      new Set(seeds.flatMap((seed) => curiosityVectors(seed, { name, age: 7 }).map((v) => v.id)));
    expect(worlds("Алиса")).toEqual(worlds("Антон"));
    expect(worlds("Саша")).toEqual(worlds("Антон"));
    for (const id of ["rare-craft", "working-animals", "polar", "space", "deep-sea"])
      expect(worlds("Алиса").has(id)).toBe(true);
  });
  it("names a contrast world each evening in a shuffled order without repeats", () => {
    const child = { name: "Антон", age: 7 };
    const ids = Array.from({ length: 200 }, (_, turn) => contrastVector(child, 20_000 + turn).id);
    const size = new Set(ids).size;
    expect(size).toBeGreaterThanOrEqual(18);
    // Every world comes round before any returns, also across a reshuffle.
    ids.forEach((id, index) => expect(ids.slice(Math.max(0, index - 3), index)).not.toContain(id));
    for (let start = 0; start + size <= ids.length; start += size) {
      const from = Math.ceil((20_000 + start) / size) * size - 20_000;
      if (from + size <= ids.length) expect(new Set(ids.slice(from, from + size)).size).toBe(size);
    }
    // Shuffled, not the catalog's own order, and the same evening names the same world.
    expect(ids.slice(0, size)).not.toEqual(curiosityVectors("stories", child, Infinity).map((v) => v.id).slice(0, size));
    expect(contrastVector(child, 20_005)).toBe(contrastVector(child, 20_005));
  });
  it("keeps the contrast world suited to the age and outside saved interests", () => {
    const turns = Array.from({ length: 80 }, (_, turn) => turn);
    const little = new Set(turns.map((turn) => contrastVector({ name: "Алиса", age: 4 }, turn).id));
    expect(little.has("lighthouse")).toBe(true);
    expect(little.has("deep-sea")).toBe(false);
    const spaceFan = turns.map((turn) =>
      contrastVector({ name: "Антон", age: 7 }, turn, ["Космос и ракеты", "Динозавры"]),
    );
    for (const world of spaceFan) expect(`${world.name} ${world.theme} ${world.world}`).not.toMatch(/косм|динозавр/iu);
    for (const world of spaceFan) expect(world.world).not.toMatch(/кино|мультфильм|рекорд/u);
  });
  it.each(["Рыбы", "Увлекается дайвингом", "Морские обитатели", "Жизнь рыб", "Подводный мир"])("excludes the ocean domain for the known concept %s", (interest) => {
    expect(contrastInterestDomains([interest])).toContain("ocean");
    for (let turn = 0; turn < 80; turn += 1)
      expect(contrastVector({ name: "Антон", age: 9 }, turn, [interest]).domain).not.toBe("ocean");
  });
  it.each(["Поезда", "Играет с паровозами", "Железные дороги", "Локомотивы"])("excludes an express for the rail concept %s", (interest) => {
    expect(contrastInterestDomains([interest])).toContain("rail");
    for (let turn = 0; turn < 80; turn += 1)
      expect(contrastVector({ name: "Антон", age: 7 }, turn, [interest]).domain).not.toBe("rail");
  });
  it("matches complete concepts, not coincidental substrings, and leaves unknown interests alone", () => {
    expect(contrastInterestDomains(["Морепродукты", "Замокание", "Рыбаков", "Любимый выдуманный мир"])).toEqual([]);
    for (let turn = 0; turn < 40; turn += 1)
      expect(contrastVector({ name: "Антон", age: 7 }, turn, ["Неизвестное увлечение"])).toBe(contrastVector({ name: "Антон", age: 7 }, turn));
  });
  it("normalizes spelling and combines several interests without excluding unrelated domains", () => {
    expect(contrastInterestDomains(["  ЗВЁЗДЫ! ", "поездами", "дайвинг"])).toEqual(["ocean", "rail", "astronomy"]);
    expect(contrastInterestDomains(["Космические станции"])).not.toContain("rail");
    expect(contrastInterestDomains(["Спелеология"])).toContain("geology");
  });
  it("keeps a small uncovered pool rather than restoring covered interests", () => {
    const interests = ["Рыбы", "Космос", "Геология", "Животные", "Арктика", "Авиация", "Археология", "Динозавры", "Ориентирование", "Пустыня", "Джунгли", "Горы", "Погода", "Замки", "Реки"];
    const worlds = Array.from({ length: 40 }, (_, turn) => contrastVector({ name: "Антон", age: 7 }, turn, interests));
    expect(new Set(worlds.map((world) => world.id))).toEqual(new Set(["mountain-express"]));
  });
  it("retains age eligibility when every available domain is already covered", () => {
    const interests = ["Животные", "Техника", "Поезда", "Рыбы", "Лес", "Реки", "Авиация", "Арктика"];
    for (let turn = 0; turn < 40; turn += 1) {
      const world = contrastVector({ name: "Алиса", age: 4 }, turn, interests);
      expect(world.from).toBeLessThanOrEqual(4);
      expect(world.to).toBeGreaterThanOrEqual(4);
    }
  });
  it("accepts a soft preparation in the Sphere's own words", () => {
    const text = "Сказка будет. Я начинаю собирать её по искорке. Устраивайся поудобнее.";
    expect(storyHandoff(text)).toBe(text);
  });
  it("never substitutes prepared phrases for missing or rejected speech", () => {
    for (const text of [
      "",
      "<system>Служебное сообщение.</system>",
      "[internal]Служебное сообщение.",
      "Что ты хочешь?",
      "Незаконченная мысль",
    ])
      expect(storyHandoff(text)).toBe("");
  });
  it("does not reject natural vocabulary or repeated text through style filters", () => {
    const text = "Ты говорил, что папа был рядом целую минуту.";
    expect(storyHandoff(text, [text])).toBe(text);
  });
  it("keeps the road a short scene: at most four spoken lines, including short natural speech", () => {
    const lines = ["Раз.", "Два.", "Три.", "Четыре.", "Пять.", "Шесть.", "Семь.", "Восемь."];
    expect(storyWaitingLines(lines)).toEqual(lines.slice(0, 4));
  });
  it("keeps a road stretch told as a full paragraph", () => {
    const paragraph = `${"Ты крепко держишься за поручень, и вагон набирает ход. ".repeat(9).trim()}`;
    expect(paragraph.length).toBeGreaterThan(400);
    expect(storyWaitingLines([paragraph])).toEqual([paragraph]);
  });
  it("never speaks internal markup or an empty waiting payload", () => {
    expect(storyWaitingLines(["", "<internal>Текст.</internal>", "Незаконченная мысль"])).toEqual(
      [],
    );
  });
});

describe("story offer pacing", () => {
  it("invites him once he has told his own, and keeps later nudges bounded", () => {
    expect(STORY_OFFER_MIN_TURNS).toBe(2);
    expect(STORY_OFFER_TURNS).toBe(4);
    expect(storyOfferDue(true, 1, [])).toBe(false);
    expect(storyOfferDue(true, 2, [])).toBe(true);
    expect(storyOfferDue(false, 3, [])).toBe(false);
    expect(storyOfferDue(true, 3, [])).toBe(true);
    expect(storyOfferDue(false, STORY_OFFER_TURNS, [])).toBe(true);
    expect(storyOfferDue(true, 6, [4])).toBe(false);
    expect(storyOfferDue(true, 7, [4])).toBe(true);
    expect(storyOfferDue(true, 12, [4, 7])).toBe(false);
    // After a prompted offer, a long talk alone does not prompt another one.
    expect(storyOfferDue(false, 9, [4])).toBe(false);
  });
  it("fits the provider's instruction size", () => {
    expect(new TextEncoder().encode(INVITE_STEP_NOTE).length).toBeLessThanOrEqual(480);
  });
});

describe("late caller transcripts", () => {
  it("do not cut off a reply that began after the child stopped speaking", () => {
    expect(interruptsReply({ start_ms: 9000, end_ms: 11800 }, 12500)).toBe(false);
  });
  it("interrupt when the child speaks after the reply began or timing is unknown", () => {
    expect(interruptsReply({ start_ms: 13000, end_ms: 14000 }, 12500)).toBe(true);
    expect(interruptsReply({ start_ms: 9000, end_ms: 11800 }, undefined)).toBe(true);
    expect(interruptsReply({}, 12500)).toBe(true);
  });
});

describe("returning to earlier conversations", () => {
  const now = Date.parse("2026-11-27T18:00:00Z");

  it("reports how long ago a conversation was in whole days", () => {
    expect(daysAgo("2026-11-27T17:00:00Z", now)).toBe(0);
    expect(daysAgo("2026-11-26T19:00:00Z", now)).toBe(1);
    expect(daysAgo("2026-11-17T18:00:00Z", now)).toBe(10);
  });

  it("never reports a negative or guessed age", () => {
    expect(daysAgo("2026-11-28T18:00:00Z", now)).toBe(0);
    expect(daysAgo("not a date", now)).toBeNull();
  });

  it("keeps the opening within the provider's instruction limit", () => {
    expect(new TextEncoder().encode(SPHERE_OPENING).length).toBeLessThanOrEqual(480);
  });
});

describe("what the Sphere opens a conversation with", () => {
  const now = Date.parse("2026-11-28T20:00:00Z");
  const size = (text: string) => new TextEncoder().encode(text).length;
  const open = (input: Partial<Parameters<typeof sphereOpening>[0]>) =>
    sphereOpening({ parentNotes: [], voiceNotes: [], recentDialogue: [], now, ...input });
  const illness = { date: "2026-11-28T19:47:00Z", statement: "Антон болел, но теперь выздоровел." };
  const railway = {
    date: "2026-11-27T20:21:00Z",
    statements: "Я строил железную дорогу у бабушки",
  };

  it("asks about something the parent said was ahead once its day has come", () => {
    const opening = open({
      parentNotes: [{ date: "2026-11-27T18:00:00Z", statement: "Завтра идём в кукольный театр" }],
      recentDialogue: [
        {
          id: "evening",
          date: "2026-11-27T19:30:00Z",
          source: "dialogue_only" as const,
          lines: [{ role: "assistant" as const, text: "Привет! Завтра ты идёшь в театр." }],
        },
      ],
    });
    expect(opening.kind).toBe("awaited");
    expect(opening.brief).toContain("Завтра идём в кукольный театр");
    expect(opening.brief).toContain("Срок события: сегодня (2026-11-28)");
    // The command never asserts an unnamed awaited day: the event is named or not asked.
    expect(opening.command).toContain("назови его и спроси о нём с учётом срока");
    expect(opening.command).not.toContain("Настал день");
    expect(new TextEncoder().encode(opening.command).length).toBeLessThanOrEqual(480);
  });

  it("asks about a past event on one evening only, never on the next", () => {
    const call = (id: string, date: string, text: string) => ({
      id,
      date,
      source: "dialogue_only" as const,
      lines: [{ role: "assistant" as const, text }],
    });
    const game = { date: "2026-11-25T18:00:00Z", statement: "Завтра у Антона игра, пожелай удачи" };
    const wished = call("wish", "2026-11-25T19:30:00Z", "Привет! Удачи тебе завтра на игре.");
    const asked = call("asked", "2026-11-26T19:30:00Z", "Привет! Как прошла игра?");
    // The evening after the wish may ask how it went.
    expect(open({ parentNotes: [game], recentDialogue: [wished] }).kind).toBe("awaited");
    // Every evening after that opens with the tale: the event is not named again.
    const next = open({ parentNotes: [game], recentDialogue: [wished, asked] });
    expect(next.kind).toBe("default");
    expect(next.brief).not.toContain("Завтра у Антона игра");
    // The same holds for what the child himself was looking forward to.
    const trip = { date: "2026-11-25T19:30:00Z", statements: "Завтра я еду на дачу", when: "ahead" as const };
    expect(open({ voiceNotes: [trip], recentDialogue: [wished] }).kind).toBe("awaited");
    const later = open({ voiceNotes: [trip], recentDialogue: [wished, asked] });
    expect(later.kind).toBe("default");
    expect(later.brief).not.toContain("еду на дачу");
  });

  it("keeps a future event pending through earlier calls and asks once on its local day", () => {
    const plan = { date: "2026-12-06T18:00:00Z", statements: "У меня послезавтра важная игра", when: "ahead" as const };
    const call = (date: string): import("./child-conversation").RecentVoiceDialogue => ({
      id: date, date, source: "dialogue_only", lines: [{ role: "assistant", text: "Привет!" }],
    });
    const earlier = [call("2026-12-06T18:00:00Z"), call("2026-12-07T18:00:00Z")];
    expect(open({ voiceNotes: [plan], recentDialogue: earlier, now: Date.parse("2026-12-07T19:00:00Z"), timeZone: "Europe/Moscow" }).kind).toBe("default");
    expect(open({ voiceNotes: [plan], recentDialogue: earlier, now: Date.parse("2026-12-08T18:00:00Z"), timeZone: "Europe/Moscow" }).kind).toBe("awaited");
    expect(open({ voiceNotes: [plan], recentDialogue: [...earlier, call("2026-12-08T18:00:00Z")], now: Date.parse("2026-12-08T19:00:00Z"), timeZone: "Europe/Moscow" }).kind).toBe("default");
  });

  it("never opens with an imagined awaited event", () => {
    expect(open({ voiceNotes: [{ date: "2026-11-27T18:00:00Z", statements: "Завтра полечу на драконе", when: "ahead", imagined: true }] }).kind).toBe("default");
  });

  it("shows a memory once: news the Sphere already had at its last greeting does not open again", () => {
    const greeted = {
      id: "morning",
      date: "2026-11-29T09:28:00Z",
      source: "dialogue_only" as const,
      lines: [{ role: "assistant" as const, text: "Привет! Я знаю, ты уже выздоровел." }],
    };
    const again = open({ parentNotes: [illness], recentDialogue: [greeted] });
    expect(again.kind).toBe("default");
    expect(again.command).not.toContain("болел");
    expect(again.brief).not.toContain("Антон болел");
    const later = { date: "2026-11-29T12:00:00Z", statement: "Завтра Антон идёт в цирк." };
    const next = open({ parentNotes: [illness, later], recentDialogue: [greeted] });
    expect(next.kind).toBe("parent");
    expect(next.command).toContain("цирк");
    expect(next.command).not.toContain("болел");
  });
  it("keeps what the child told last time as background, never as the obligatory start", () => {
    const opening = open({ voiceNotes: [railway] });
    expect(opening.kind).toBe("default");
    expect(opening.command).not.toContain("железную дорогу");
    expect(opening.brief).toContain("storyInterest");
    expect(opening.brief).not.toContain("железную дорогу");
  });
  it("opens with fresh news written by the parent, ahead of the last talk", () => {
    const opening = open({ parentNotes: [illness], voiceNotes: [railway] });
    expect(opening.kind).toBe("parent");
    expect(opening.command).toContain("Антон болел, но теперь выздоровел.");
    expect(opening.brief).not.toContain("железную дорогу");
  });

  it("opens straight with the hook into his interest when the parent wrote nothing fresh", () => {
    const old = { date: "2026-11-20T10:00:00Z", statement: "Был у врача." };
    const child = { name: "Антон", age: 7 };
    const opening = open({ parentNotes: [old], voiceNotes: [railway], child });
    expect(opening.kind).toBe("default");
    expect(opening.brief).toContain("storyInterest");
    expect(opening.brief).not.toContain("Был у врача");
  });
  it("keeps the complete long themed hook in the brief and sends a bounded greeting command", () => {
    const interest = "Космос и далёкие звёзды с необычными планетами, кометами и туманностями";
    const opening = open({ interest, contrast: "ледоколов, полярных льдов и северного сияния" });
    expect(opening.kind).toBe("default");
    expect(opening.command).toBe(OPENING_FROM_BRIEF);
    expect(opening.brief).toContain("Космос");
    expect(opening.brief).toContain(
      "поделись достоверным удивительным фактом и дай выбор из двух направлений: первое открывает действие приключения по теме этого факта, второе — действие приключения в мире ледоколов, полярных льдов и северного сияния.",
    );
    expect(new TextEncoder().encode(opening.command).length).toBeLessThanOrEqual(OPENING_COMMAND_BYTES);
  });
  it("does not bring back a talk older than three days", () => {
    const opening = open({ voiceNotes: [{ ...railway, date: "2026-11-23T20:00:00Z" }] });
    expect(opening.kind).toBe("default");
    expect(opening.brief).not.toContain("железную дорогу");
  });

  it("shows earlier greetings so an opening is not repeated", () => {
    const opening = open({
      parentNotes: [illness],
      recentDialogue: [
        {
          id: "c1",
          date: "2026-11-28T19:50:00Z",
          source: "dialogue_only",
          lines: [
            { role: "assistant", text: "Привет, Антон. " },
            { role: "assistant", text: "Рад, что ты поправился!" },
            { role: "user", text: "Да" },
          ],
        },
      ],
    });
    expect(opening.brief).toContain("«Привет, Антон. Рад, что ты поправился!»");
  });

  it("keeps the last 15 greetings in the opening brief and drops older ones", () => {
    const calls = Array.from({ length: 16 }, (_, index) => ({
      id: `call-${index + 1}`,
      date: new Date(now - (16 - index) * 86_400_000).toISOString(),
      source: "dialogue_only" as const,
      lines: [{ role: "assistant" as const, text: `Приветствие номер ${index + 1}` }],
    }));
    const opening = open({ recentDialogue: calls, interest: "Роботы" });
    expect(opening.brief).not.toContain("«Приветствие номер 1»");
    expect(opening.brief).toContain("«Приветствие номер 2»");
    expect(opening.brief).toContain("«Приветствие номер 16»");
  });

  it("keeps every command within the provider limit, however long the news is", () => {
    const long = { date: illness.date, statement: "Очень длинная новость о ребёнке. ".repeat(40) };
    expect(size(open({ parentNotes: [long] }).command)).toBeLessThanOrEqual(OPENING_COMMAND_BYTES);
    expect(size(open({ voiceNotes: [railway] }).command)).toBeLessThanOrEqual(
      OPENING_COMMAND_BYTES,
    );
    expect(size(open({}).command)).toBeLessThanOrEqual(OPENING_COMMAND_BYTES);
  });
  it("fits the limit with something awaited beside any other memory, and still names it", () => {
    // Greeted with on an earlier call, so it is no longer news but may have come due.
    const awaitedNews = { date: "2026-11-25T10:00:00Z", statement: "Послезавтра Антон идёт в цирк" };
    const earlier = [
      {
        id: "c",
        date: "2026-11-26T08:00:00Z",
        source: "dialogue_only" as const,
        lines: [{ role: "assistant" as const, text: "Привет!" }],
      },
    ];
    const told = {
      date: "2026-11-27T19:00:00Z",
      statements: "Я собирал очень длинную железную дорогу. ".repeat(10),
    };
    const quiet = open({ parentNotes: [awaitedNews], recentDialogue: earlier });
    expect(size(quiet.command)).toBeLessThanOrEqual(OPENING_COMMAND_BYTES);
    const both = open({ parentNotes: [awaitedNews], voiceNotes: [told], recentDialogue: earlier });
    expect(both.kind).toBe("awaited");
    expect(size(both.command)).toBeLessThanOrEqual(OPENING_COMMAND_BYTES);
    expect(both.command).toContain("ожидаемое событие");
    expect(both.command).not.toContain("Я собирал");
  });
  it("remembers something the child was looking forward to after the last talk has faded", () => {
    const opening = open({
      voiceNotes: [
        { date: "2026-11-23T19:00:00Z", statements: "В выходные я поеду на дачу", when: "ahead" },
        { date: "2026-11-24T19:00:00Z", statements: "Я лепил ёжика" },
      ],
    });
    expect(opening.kind).toBe("awaited");
    expect(opening.brief).toContain("Ребёнок сам ждал");
    expect(opening.brief).toContain("поеду на дачу");
    expect(opening.command).toContain("ожидаемое событие");
    expect(opening.brief).not.toContain("лепил ёжика");
  });
});

describe("a silent child is waiting for the Sphere to go on", () => {
  it("continues only after the Sphere spoke last, at most twice per silence", () => {
    expect(quietContinuationDue("assistant", 0)).toBe(true);
    expect(quietContinuationDue("assistant", 1)).toBe(true);
    expect(quietContinuationDue("assistant", QUIET_CONTINUATIONS)).toBe(false);
    expect(quietContinuationDue("user", 0)).toBe(false);
    expect(quietContinuationDue(undefined, 0)).toBe(false);
  });
  it("reports silence once, after seven quiet seconds at an open microphone", () => {
    expect(callerQuiet({ open: true, quietMs: 6999, reported: false })).toBe(false);
    expect(callerQuiet({ open: true, quietMs: 7000, reported: false })).toBe(true);
    expect(callerQuiet({ open: true, quietMs: 20_000, reported: true })).toBe(false);
    expect(callerQuiet({ open: false, quietMs: 20_000, reported: false })).toBe(false);
  });
  it("fits the provider's instruction size", () => {
    expect(new TextEncoder().encode(CHILD_QUIET_NUDGE).length).toBeLessThanOrEqual(480);
    expect(new TextEncoder().encode(UNANSWERED_TURN_NUDGE).length).toBeLessThanOrEqual(480);
  });
});
