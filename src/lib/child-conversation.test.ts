import { describe, expect, it } from "vitest";
import {
  daysAgo,
  SPHERE_OPENING,
  STORY_OFFER_CUE,
  storyOfferDue,
  nextVoiceTask,
  interruptsReply,
  chooseConversationTopic,
  chooseConversationTopics,
  storyHandoff,
  storyWaitingLines,
  type RecentVoiceDialogue,
} from "./child-conversation";

const call = (text: string): RecentVoiceDialogue => ({
  id: "past",
  date: "2026-11-24",
  source: "dialogue_only",
  lines: [{ role: "assistant", text }],
});

describe("conversation diversity and story bridge", () => {
  it("does not choose toys again after the Sphere asked about toys", () => {
    for (const seed of ["one", "two", "three", "four", "five"])
      expect(chooseConversationTopic([call("Какая у тебя любимая игрушка?")], seed).id).not.toBe(
        "play",
      );
  });
  it("avoids both most recent question topics even when their earlier frequency was lower", () => {
    const history = [call("Что ты любишь изобретать?"), call("Что нравится в сказках?")];
    for (const seed of ["one", "two", "three", "four"])
      expect(["making", "stories"]).not.toContain(chooseConversationTopic(history, seed).id);
  });
  it("offers three different sides of life to move to, none of them just asked about", () => {
    const history = [call("Какая у тебя любимая игрушка?")];
    const offered = chooseConversationTopics(history, "seed").map((topic) => topic.id);
    expect(new Set(offered).size).toBe(3);
    expect(offered).not.toContain("play");
  });
  it("caller interests alone do not mark a question as already asked", () => {
    const seed = "one";
    const empty = chooseConversationTopic([], seed);
    const history: RecentVoiceDialogue[] = [
      {
        ...call(""),
        lines: [
          { role: "user", text: "Я люблю игрушки, космос и сказки. Люблю изобретать. А ты?" },
        ],
      },
    ];
    expect(chooseConversationTopic(history, seed).id).toBe(empty.id);
  });
  it("rotates unused directions across calls instead of hardcoding a toy question", () => {
    expect(
      new Set(Array.from({ length: 18 }, (_, i) => chooseConversationTopic([], String(i)).id)).size,
    ).toBeGreaterThanOrEqual(8);
  });
  it("accepts a soft preparation in the Sphere's own words", () => {
    const text = "Сказка будет. Я начинаю собирать её по искорке. Устраивайся поудобнее.";
    expect(storyHandoff(text)).toBe(text);
  });
  it("never substitutes prepared phrases for missing or rejected speech", () => {
    for (const text of [
      "",
      "Закрой глаза.",
      "Идёт генерация сказки.",
      "Что ты хочешь?",
      "Незаконченная мысль",
    ])
      expect(storyHandoff(text)).toBe("");
  });
  it("does not replay an identical recent transition", () => {
    const text = "Сказка уже рядом. Устраивайся поудобнее, я начинаю её готовить.";
    expect(storyHandoff(text, [text])).toBe("");
  });
  it("keeps at most eight distinct waiting reminders and drops backchannels", () => {
    const lines = Array.from(
      { length: 10 },
      (_, i) => `Угу. Я всё ещё думаю над сказкой номер ${i}.`,
    );
    const kept = storyWaitingLines(lines);
    expect(kept).toHaveLength(8);
    expect(kept.join(" ")).not.toMatch(/угу/iu);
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

describe("a short talk that leads to a story", () => {
  const talk = (...texts: string[]) =>
    texts.map((text, index) => ({
      role: index % 2 ? ("user" as const) : ("assistant" as const),
      text,
    }));

  it("keeps listening while the child has answered fewer than four times", () => {
    expect(
      storyOfferDue(talk("Привет! Как вечер?", "Хорошо.", "Чем занимался?", "Строил базу.")),
    ).toBe(false);
  });

  it("asks for a story invitation after the fourth answer", () => {
    expect(
      storyOfferDue(
        talk(
          "Привет!",
          "Привет.",
          "Чем занимался?",
          "Строил.",
          "Из чего?",
          "Из одеяла.",
          "А кто там?",
          "Я.",
        ),
      ),
    ).toBe(true);
  });

  it("stops the questions after a second «не знаю»", () => {
    expect(
      storyOfferDue(talk("Привет! Что нового?", "Не знаю.", "А что рядом?", "Ну не знаю")),
    ).toBe(true);
    expect(storyOfferDue(talk("Привет! Что нового?", "Не знаю.", "А что рядом?", "Подушка."))).toBe(
      false,
    );
  });

  it("counts an answer split into several transcript pieces once", () => {
    const lines = [
      { role: "assistant" as const, text: "Привет!" },
      { role: "user" as const, text: "Я сегодня " },
      { role: "user" as const, text: "строил " },
      { role: "user" as const, text: "базу " },
      { role: "user" as const, text: "из одеяла." },
    ];
    expect(storyOfferDue(lines)).toBe(false);
  });

  it("stays quiet once a story was offered or asked for", () => {
    const long = talk(
      "Привет!",
      "Привет.",
      "Чем занят?",
      "Играю.",
      "Во что?",
      "В базу.",
      "Хочешь сказку про базу?",
      "Нет.",
    );
    expect(storyOfferDue(long)).toBe(false);
    expect(storyOfferDue([...long, ...talk("А что ещё?", "Не знаю.", "Ладно.", "Не знаю.")])).toBe(
      false,
    );
  });

  it("keeps the cue within the provider's instruction limit", () => {
    expect(new TextEncoder().encode(STORY_OFFER_CUE).length).toBeLessThanOrEqual(480);
  });
});

describe("nextVoiceTask", () => {
  const idle = { consented: false, storyRequested: false, storyFailed: false, delegations: 0 };
  it("starts the story on verified consent without a Live handoff", () => {
    expect(nextVoiceTask({ ...idle, consented: true })).toBe("story");
    expect(nextVoiceTask({ ...idle, consented: true, delegations: 1 })).toBe("story");
  });
  it("never starts a second story or repeats a failed attempt on the same words", () => {
    expect(nextVoiceTask({ ...idle, consented: true, storyRequested: true })).toBeNull();
    expect(nextVoiceTask({ ...idle, consented: true, storyFailed: true })).toBeNull();
    expect(nextVoiceTask({ ...idle, consented: true, storyFailed: true, delegations: 1 })).toBe(
      "delegation",
    );
  });
  it("does nothing without consent or a handoff", () => {
    expect(nextVoiceTask(idle)).toBeNull();
    expect(nextVoiceTask({ ...idle, delegations: 2 })).toBe("delegation");
  });
});
