import { describe, expect, it } from "vitest";
import {
  appendVoiceLine,
  dropUnheardSpeech,
  buildJournal,
  journalDays,
  journalWindow,
  type JournalEntry,
  highlightMemory,
  memoryTerms,
  type VoiceLine,
} from "./journal";
import { createDemoWorld as createSeed } from "@/test/demo-world";
import { parentContext, type ParentMessage } from "./parent-chat";

describe("unified Sphere journal", () => {
  it("keeps the two voices and parent corrections as three distinct authors in time order", () => {
    const world = createSeed();
    world.stories = [];
    const parent: ParentMessage = {
      id: "parent",
      role: "user",
      parts: [{ type: "text", text: "Это игрушка, не настоящий динозавр" }],
      metadata: { createdAt: "2026-11-24T18:03:00Z" },
    };
    const journal = buildJournal(
      [parent],
      [
        {
          id: "call",
          created_at: "2026-11-24T18:00:00Z",
          caller_text: "У меня динозавр",
          transcript: [
            { role: "assistant", text: "Что ты любишь?", createdAt: "2026-11-24T18:01:00Z" },
            { role: "user", text: "У меня динозавр", createdAt: "2026-11-24T18:02:00Z" },
          ],
        },
      ],
      [],
      world,
    );
    expect(journal.map((entry) => entry.author)).toEqual(["sphere", "child", "parent"]);
    expect(journal.filter((entry) => entry.author === "child")).toHaveLength(1);
    expect(parentContext([parent])).toEqual([
      { date: "2026-11-24T18:03:00Z", statement: "Это игрушка, не настоящий динозавр" },
    ]);
  });
  it("retains full immutable prose as exactly one Sphere message", () => {
    const world = createSeed();
    const story = world.stories[0];
    if (!story) throw new Error("Fixture needs a story");
    world.stories = [
      {
        ...story,
        title: "Тайна маяка",
        scenes: [
          {
            title: "Путь",
            text: "Антоша отправился к морю.\nЛис шёл рядом.",
            art: "sea",
            sfx: "wind",
          },
          { title: "Маяк", text: "Стеклянный ключ открыл дверь.", art: "sea", sfx: "chime" },
        ],
      },
    ];
    const entries = buildJournal([], [], [], world);
    expect(entries).toHaveLength(1);
    expect(entries[0]?.author).toBe("sphere");
    expect(entries[0]?.text).toBe(
      "Тайна маяка\n\nАнтоша отправился к морю.\nЛис шёл рядом.\n\nСтеклянный ключ открыл дверь.",
    );
  });
  it("does not invent missing historical Sphere transcripts", () => {
    const world = createSeed();
    world.stories = [];
    const entries = buildJournal(
      [],
      [
        {
          id: "old",
          caller_text: "Люблю поезда",
          created_at: "2026-11-24T18:00:00Z",
          transcript: [],
        },
      ],
      [],
      world,
    );
    expect(entries.map((entry) => [entry.author, entry.text])).toEqual([["child", "Люблю поезда"]]);
  });
  it("records creation separately and never describes a stopped story as fully told", () => {
    const world = createSeed();
    world.stories = [];
    const entries = buildJournal(
      [],
      [],
      [
        {
          id: "request",
          status: "saved",
          story_id: "story",
          creating_at: "2026-11-24T18:00:00Z",
          finished_at: "2026-11-24T18:20:00Z",
          playback_outcome: "stopped",
        },
      ],
      world,
    );
    expect(entries).toHaveLength(2);
    expect(entries[1]?.text).toBe("Рассказ сказки остановлен.");
  });
  it("joins provider chunks without inventing words or losing speaker changes", () => {
    const lines: VoiceLine[] = [];
    appendVoiceLine(lines, "assistant", "Привет, ", "2026-11-24T18:00:00Z");
    appendVoiceLine(lines, "assistant", "Антоша.", "2026-11-24T18:00:01Z");
    appendVoiceLine(lines, "user", "Привет!", "2026-11-24T18:00:02Z");
    expect(lines.map((line) => [line.role, line.text])).toEqual([
      ["assistant", "Привет, Антоша."],
      ["user", "Привет!"],
    ]);
  });
  it("highlights known text only, keeping spelling, whitespace and punctuation intact", () => {
    const world = createSeed();
    world.child.hobbies = "Динозавры";
    world.child.character = "";
    world.child.favorites = "";
    world.child.dream = "";
    const text = "Люблю динозавры, но не супердинозавры и не драконы.";
    const parts = highlightMemory(text, memoryTerms(world));
    expect(parts.map((part) => part.text).join("")).toBe(text);
    expect(parts.filter((part) => part.kind)).toEqual([
      { text: "динозавры", kind: "child", category: "interest" },
    ]);
  });
  it("carries the saved fact and interest categories into exact inline matches without inventing knowledge", () => {
    const world = createSeed();
    world.knowledge = [
      { key: "fact", text: "Синий самокат", category: "fact", source: "parent", deleted: false },
      { key: "interest", text: "Космос", category: "interest", source: "parent", deleted: false },
      { key: "deleted", text: "Драконы", category: "interest", source: "parent", deleted: true },
    ];
    const text = "Синий самокат, космос и драконы.";
    const parts = highlightMemory(text, memoryTerms(world));
    expect(parts.map((part) => part.text).join("")).toBe(text);
    expect(parts.filter((part) => part.category)).toEqual([
      { text: "Синий самокат", kind: "child", category: "fact" },
      { text: "космос", kind: "child", category: "interest" },
    ]);
  });
  it("logs memory additions as bare events without the saved text", () => {
    const world = createSeed();
    world.stories = [];
    const at = "2026-12-02T18:00:00+00:00";
    world.knowledge = [
      { key: "a", text: "Синий самокат", category: "fact", source: "voice", deleted: false, addedAt: at },
      { key: "b", text: "Кошка Мурка", category: "fact", source: "voice", deleted: true, addedAt: at },
      { key: "c", text: "Космос", category: "interest", source: "parent", deleted: false, addedAt: "2026-12-02T19:00:00+00:00" },
      { key: "d", text: "Роботы", category: "interest", source: "introduction", deleted: false, addedAt: at },
      { key: "e", text: "Лодки", category: "interest", source: "parent", deleted: false, addedAt: null },
    ];
    const events = buildJournal([], [], [], world).filter((entry) => entry.kind === "event");
    expect(events.map((entry) => entry.text)).toEqual([
      "Добавлены факты в память.",
      "Добавлен интерес в память.",
    ]);
  });
  it("keeps a single spoken word intact when input and output chunks arrive interleaved", () => {
    const lines: VoiceLine[] = [];
    appendVoiceLine(lines, "user", "Мой любимый динозавр — триц", "2026-11-24T18:00:00Z", true);
    appendVoiceLine(lines, "assistant", "О, триц", "2026-11-24T18:00:01Z", true);
    appendVoiceLine(lines, "user", "ератоп", "2026-11-24T18:00:02Z");
    appendVoiceLine(lines, "assistant", "ератопс!", "2026-11-24T18:00:02Z");
    appendVoiceLine(lines, "user", "с.", "2026-11-24T18:00:03Z");
    expect(lines.map((line) => line.text)).toEqual([
      "Мой любимый динозавр — трицератопс.",
      "О, трицератопс!",
    ]);
    appendVoiceLine(lines, "user", "Да.", "2026-11-24T18:01:00Z", true);
    expect(lines).toHaveLength(3);
  });
  it("chooses the longest exact entity name once and treats punctuation literally", () => {
    const parts = highlightMemory("Синий самокат и C++", [
      { text: "Синий самокат", kind: "child" },
      { text: "самокат", kind: "world" },
      { text: "C++", kind: "child" },
    ]);
    expect(parts.filter((part) => part.kind).map((part) => part.text)).toEqual([
      "Синий самокат",
      "C++",
    ]);
  });
  it("keeps only the reply text the caller heard", () => {
    const lines: Parameters<typeof appendVoiceLine>[0] = [];
    appendVoiceLine(lines, "assistant", "Это классная идея.", "2026-11-28T18:00:00Z", true);
    appendVoiceLine(lines, "user", "Ну давай", "2026-11-28T18:00:01Z", true);
    appendVoiceLine(lines, "assistant", " Представь, что антенна ловит", "2026-11-28T18:00:02Z");
    dropUnheardSpeech(lines, " Представь, что антенна ловит");
    expect(lines.map((line) => line.text)).toEqual(["Это классная идея.", "Ну давай"]);
    appendVoiceLine(lines, "assistant", "Робот ищет", "2026-11-28T18:00:03Z", true);
    dropUnheardSpeech(lines, "Робот ищет");
    expect(lines).toHaveLength(2);
    dropUnheardSpeech(lines, "чужой текст");
    expect(lines).toHaveLength(2);
  });
});

describe("journal opens on its latest entries", () => {
  const entries: JournalEntry[] = Array.from({ length: 100 }, (_, index) => ({
    id: `e${index}`,
    date: new Date(Date.UTC(2026, 10, 1 + Math.floor(index / 30), 12, index % 30)).toISOString(),
    author: "sphere",
    text: "…",
    kind: "dialogue",
  }));

  it("shows only the last page first and steps back one page at a time", () => {
    const opening = journalWindow(entries, null, 40);
    expect(opening.visible.map((entry) => entry.id)).toEqual(entries.slice(60).map((e) => e.id));
    const back = journalWindow(entries, entries[opening.earlier]!.id, 40);
    expect(back.start).toBe(20);
    expect(journalWindow(entries, entries[back.earlier]!.id, 40).start).toBe(0);
  });

  it("keeps earlier lines on screen when a new one arrives", () => {
    const anchor = journalWindow(entries, null, 40).visible[0]!.id;
    const grown = [...entries, { ...entries[0]!, id: "new" }];
    expect(journalWindow(grown, anchor, 40).visible).toHaveLength(41);
  });

  it("groups consecutive entries under one day", () => {
    const days = journalDays(entries);
    expect(days.map((day) => day.entries.length)).toEqual([30, 30, 30, 10]);
  });
});
