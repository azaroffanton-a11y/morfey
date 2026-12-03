import { describe, expect, it } from "vitest";
import {
  daysAgo,
  SPHERE_OPENING,
  OPENING_COMMAND_BYTES,
  sphereOpening,
  interruptsReply,
  chooseConversationTopics,
  conversationDirection,
  STORY_OFFER_NUDGE,
  CALLBACK_RELEASE_NUDGE,
  CHILD_QUIET_NUDGE,
  UNANSWERED_TURN_NUDGE,
  QUIET_CONTINUATIONS,
  quietContinuationDue,
  callerQuiet,
  callbackReleaseDue,
  STORY_OFFER_TURNS,
  storyOfferDue,
  storyHandoff,
  storyWaitingLines,
} from "./child-conversation";

describe("conversation diversity and story bridge", () => {
  it("offers three different sides of life each call", () => {
    for (const seed of ["one", "two", "three", "four", "five"])
      expect(new Set(chooseConversationTopics(seed).map((topic) => topic.id)).size).toBe(3);
  });
  it("varies the offered sides across calls instead of hardcoding one question", () => {
    expect(
      new Set(Array.from({ length: 18 }, (_, i) => chooseConversationTopics(String(i))[0]?.id))
        .size,
    ).toBeGreaterThanOrEqual(8);
  });
  it("leaves judging what was already discussed to the voice model", () => {
    const direction = conversationDirection("seed");
    expect(direction).toContain("recentDialogue");
    for (const topic of chooseConversationTopics("seed")) expect(direction).toContain(topic.focus);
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
  it("keeps at most four waiting lines, including short natural speech", () => {
    const lines = ["Раз.", "Два.", "Три.", "Четыре.", "Пять.", "Шесть.", "Семь."];
    expect(storyWaitingLines(lines)).toEqual(lines.slice(0, 4));
  });
  it("never speaks internal markup or an empty waiting payload", () => {
    expect(storyWaitingLines(["", "<internal>Текст.</internal>", "Незаконченная мысль"])).toEqual(
      [],
    );
  });
});

describe("story offer pacing", () => {
  it("offers after two turns and keeps later nudges bounded", () => {
    expect(storyOfferDue(true, 1, [])).toBe(false);
    expect(storyOfferDue(true, 2, [])).toBe(true);
    expect(storyOfferDue(true, 3, [])).toBe(true);
    expect(storyOfferDue(false, 4, [])).toBe(false);
    expect(storyOfferDue(true, 4, [])).toBe(true);
    expect(storyOfferDue(false, STORY_OFFER_TURNS, [])).toBe(true);
    expect(storyOfferDue(true, 6, [4])).toBe(false);
    expect(storyOfferDue(true, 7, [4])).toBe(true);
    expect(storyOfferDue(true, 12, [4, 7])).toBe(false);
    // After a prompted offer, a long talk alone does not prompt another one.
    expect(storyOfferDue(false, 9, [4])).toBe(false);
  });
  it("fits the provider's instruction size", () => {
    expect(new TextEncoder().encode(STORY_OFFER_NUDGE).length).toBeLessThanOrEqual(480);
    expect(new TextEncoder().encode(CALLBACK_RELEASE_NUDGE).length).toBeLessThanOrEqual(480);
  });
  it("lets a remembered opening go once, after the child has answered it", () => {
    expect(callbackReleaseDue("child", 0, false)).toBe(false);
    expect(callbackReleaseDue("parent", 1, false)).toBe(true);
    expect(callbackReleaseDue("child", 2, true)).toBe(false);
    expect(callbackReleaseDue("default", 1, false)).toBe(false);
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
  const open = (input: Partial<Parameters<typeof sphereOpening>[0]>, seed = "run") =>
    sphereOpening({ parentNotes: [], voiceNotes: [], recentDialogue: [], now, seed, ...input });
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
    expect(opening.kind).toBe("default");
    expect(opening.brief).toContain("Завтра идём в кукольный театр");
    expect(opening.brief).toContain("это уже случилось");
    // The command never asserts an unnamed awaited day: the event is named or not asked.
    expect(opening.command).toContain("назови его и спроси о нём");
    expect(opening.command).not.toContain("Настал день");
    expect(opening.brief).toContain("только назвав само событие");
    expect(new TextEncoder().encode(opening.command).length).toBeLessThanOrEqual(480);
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
  it("does not return to the notes of a talk that a later greeting already followed", () => {
    const later = {
      id: "later",
      date: "2026-11-28T20:00:00Z",
      source: "dialogue_only" as const,
      lines: [{ role: "assistant" as const, text: "Привет! Достроил железную дорогу?" }],
    };
    expect(open({ voiceNotes: [railway] }).kind).toBe("child");
    expect(open({ voiceNotes: [railway], recentDialogue: [later] }).kind).toBe("default");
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
    expect(opening.brief).toContain("переведи разговор на сегодняшнее");
  });

  it("opens with what the child told last time when the parent wrote nothing fresh", () => {
    const old = { date: "2026-11-20T10:00:00Z", statement: "Был у врача." };
    const opening = open({ parentNotes: [old], voiceNotes: [railway] });
    expect(opening.kind).toBe("child");
    expect(opening.command).toContain("железную дорогу");
    expect(opening.brief).not.toContain("Был у врача");
  });

  it("does not bring back a talk older than three days", () => {
    const opening = open({ voiceNotes: [{ ...railway, date: "2026-11-23T20:00:00Z" }] });
    expect(opening.kind).toBe("default");
    expect(opening.brief).not.toContain("железную дорогу");
  });

  it("asks something different from call to call when there is no news", () => {
    const commands = new Set(
      ["a", "b", "c", "d", "e", "f", "g", "h"].map((seed) => open({}, seed).command),
    );
    expect(commands.size).toBeGreaterThan(3);
    for (const command of commands) expect(command).not.toContain("чем он сегодня занимался");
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
    for (const seed of ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m"])
      expect(size(open({}, seed).command)).toBeLessThanOrEqual(OPENING_COMMAND_BYTES);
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
    for (const seed of ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m"]) {
      const quiet = open({ parentNotes: [awaitedNews], recentDialogue: earlier }, seed);
      expect(size(quiet.command)).toBeLessThanOrEqual(OPENING_COMMAND_BYTES);
      const both = open(
        { parentNotes: [awaitedNews], voiceNotes: [told], recentDialogue: earlier },
        seed,
      );
      expect(both.kind).toBe("child");
      expect(size(both.command)).toBeLessThanOrEqual(OPENING_COMMAND_BYTES);
      expect(both.command).toContain("Я собирал");
    }
  });
  it("remembers something the child was looking forward to after the last talk has faded", () => {
    const opening = open({
      voiceNotes: [
        { date: "2026-11-23T19:00:00Z", statements: "В выходные я поеду на дачу", when: "ahead" },
        { date: "2026-11-24T19:00:00Z", statements: "Я лепил ёжика" },
      ],
    });
    expect(opening.kind).toBe("child");
    expect(opening.brief).toContain("поеду на дачу");
    expect(opening.brief).toContain("тогда это ещё предстояло");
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
