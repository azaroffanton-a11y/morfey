import { describe, expect, it } from "vitest";
import {
  daysAgo,
  SPHERE_OPENING,
  OPENING_COMMAND_BYTES,
  sphereOpening,
  interruptsReply,
  conversationHook,
  conversationDirection,
  curiosityVectors,
  STORY_OFFER_MIN_TURNS,
  FOLLOW_STEP_NOTE,
  INVITE_STEP_NOTE,
  HOOK_STEP_NOTE,
  CHILD_QUIET_NUDGE,
  UNANSWERED_TURN_NUDGE,
  QUIET_CONTINUATIONS,
  quietContinuationDue,
  callerQuiet,
  stepNote,
  STEP_NOTES,
  STORY_OFFER_TURNS,
  storyOfferDue,
  storyHandoff,
  storyWaitingLines,
} from "./child-conversation";

describe("conversation diversity and story bridge", () => {
  it("varies the way into the talk across calls instead of hardcoding one question", () => {
    const ids = new Set(Array.from({ length: 40 }, (_, i) => conversationHook(String(i)).id));
    expect(ids).toEqual(new Set(["dispute", "guess", "best", "wish", "amazing"]));
  });
  it("names tonight's way, the leading interest and spare themes, and leaves judging repeats to the voice model", () => {
    const direction = conversationDirection("seed", { name: "Антон", age: 7 });
    expect(direction).toContain(conversationHook("seed").way);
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
    for (const id of ["rare-craft", "working-animals", "backstage", "space", "deep-sea"])
      expect(worlds("Алиса").has(id)).toBe(true);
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
    expect(new TextEncoder().encode(FOLLOW_STEP_NOTE).length).toBeLessThanOrEqual(480);
    expect(new TextEncoder().encode(HOOK_STEP_NOTE).length).toBeLessThanOrEqual(480);
    expect(new TextEncoder().encode(INVITE_STEP_NOTE).length).toBeLessThanOrEqual(480);
  });
  it("names each step of the talk right before it", () => {
    // A greeting that opened with the hook is followed by a response to what he told.
    expect(stepNote("default", 0)).toBe("follow");
    // Nothing is asked for the tale's sake: no step asks him to name a thing.
    expect(Object.keys(STEP_NOTES)).toEqual(["hook", "follow", "invite"]);
    // Then the Sphere invites him, and only his consent starts the tale.
    expect(stepNote("default", 1)).toBe("invite");
    expect(stepNote("default", 2)).toBeNull();
    // A greeting about the child's news is followed by the hook, then the response.
    expect(stepNote("parent", 0)).toBe("hook");
    expect(stepNote("parent", 1)).toBe("follow");
    expect(stepNote("awaited", 0)).toBe("hook");
    expect(stepNote("awaited", 1)).toBe("follow");
    expect(stepNote("parent", 2)).toBe("invite");
    expect(stepNote("parent", 3)).toBeNull();
    expect(stepNote(undefined, 0)).toBeNull();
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
    expect(opening.brief).toContain("это уже случилось");
    // The command never asserts an unnamed awaited day: the event is named or not asked.
    expect(opening.command).toContain("назови его и спроси о нём");
    expect(opening.command).not.toContain("Настал день");
    expect(opening.brief).toContain("только назвав само событие");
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
    expect(opening.command).toContain("заинтригуй");
    expect(opening.brief).toContain("Фон, а не начало разговора");
    expect(opening.brief).toContain("железную дорогу");
  });
  it("opens with fresh news written by the parent, ahead of the last talk", () => {
    const opening = open({ parentNotes: [illness], voiceNotes: [railway] });
    expect(opening.kind).toBe("parent");
    expect(opening.command).toContain("Антон болел, но теперь выздоровел.");
    expect(opening.brief).toContain("железную дорогу");
  });

  it("never tells the child that adults passed the news on, and lets the topic go", () => {
    const opening = open({ parentNotes: [illness] });
    expect(opening.command).toContain("Без источника");
    expect(opening.brief).toContain("Никогда не говори, что тебе об этом рассказали");
    expect(opening.brief).toContain("откликнись одной фразой и переходи к затравке");
  });

  it("opens straight with the hook into his interest when the parent wrote nothing fresh", () => {
    const old = { date: "2026-11-20T10:00:00Z", statement: "Был у врача." };
    const child = { name: "Антон", age: 7 };
    const opening = open({ parentNotes: [old], voiceNotes: [railway], child });
    expect(opening.kind).toBe("default");
    expect(opening.command).toContain("заинтригуй его по storyInterest");
    expect(opening.command).toContain("один лёгкий вопрос");
    expect(opening.brief).toContain("Затравка.");
    expect(opening.brief).toContain("Не спрашивай, чем он был занят");
    expect(opening.brief).not.toContain("Был у врача");
  });
  it("closes only the told story's plot, not its whole field", () => {
    expect(open({}).brief).toContain("Сама область (космос, спорт, звери) остаётся открытой");
  });

  it("does not bring back a talk older than three days", () => {
    const opening = open({ voiceNotes: [{ ...railway, date: "2026-11-23T20:00:00Z" }] });
    expect(opening.kind).toBe("default");
    expect(opening.brief).not.toContain("железную дорогу");
  });

  it("never opens with a question about the child's day when there is no news", () => {
    expect(open({}).command).toContain("Без вопроса о его дне");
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
    const awaitedNews = { date: "2026-11-25T10:00:00Z", statement: "В субботу Антон идёт в цирк" };
    const earlier = [
      {
        id: "c",
        date: "2026-11-27T08:00:00Z",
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
    expect(both.command).toContain("которое ему предстояло и уже прошло");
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
    expect(opening.command).toContain("которое ему предстояло и уже прошло");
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
