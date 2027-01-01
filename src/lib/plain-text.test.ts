import { describe, expect, it } from "vitest";
import { withoutEmoji, plainMorfeyText } from "./plain-text";
import { sphereSpeechText } from "./voice-delivery";
import { parseProse, storyText } from "./storycraft";
import { firstClosedScene } from "./story-stream";
import { buildJournal } from "./journal";
import { createDemoWorld } from "@/test/demo-world";
import type { ParentMessage } from "./parent-chat";

describe("one plain-text boundary for Morfey", () => {
  it("removes simple and compound emoji, flags, tones, keycaps and their controls", () => {
    for (const emoji of ["🌙🙂", "👨‍👩‍👧‍👦", "👍🏽", "🇷🇺", "1️⃣", "#️⃣", "*️⃣", "🏴\u{E0067}\u{E0062}\u{E007F}"])
      expect(withoutEmoji(`До${emoji}После`)).toBe("ДоПосле");
  });
  it("preserves words, digits, ordinary symbols and Markdown", () => {
    const text = "# Сказка\n\n## Путь\nАнтон — герой. 123 *текст* + − = № ©";
    // © is pictographic in Unicode, so use ordinary mathematical symbols here.
    const plain = text.replace(" ©", "");
    expect(plainMorfeyText(plain)).toBe(plain);
  });
  it("does not trim spaces between streamed fragments or leave compound controls", () => {
    const chunks = ["Привет, ", "Антон!", " 🌙", " 👨", "\u200D", "👩", "\u200D👧", " Давай ", "поговорим."];
    expect(chunks.map(withoutEmoji).join(""))
      .toBe("Привет, Антон!   Давай поговорим.");
    expect(plainMorfeyText(chunks.join("")))
      .toBe("Привет, Антон! Давай поговорим.");
  });
  it("cleans both speech modes without changing words or paragraph breaks", () => {
    for (const narration of [true, false])
      expect(sphereSpeechText("Привет 🌙 Антон", narration)).toBe("Привет Антон");
    expect(plainMorfeyText("Один 🌙\n\nДва 🙂")).toBe("Один\n\nДва");
  });
  it("uses identical clean prose for the streamed opening and saved tale", () => {
    const raw = "# Тайна 🌙\n## Начало 🙂\nАнтон нашёл ключ 🗝️.\n## Путь\nОн открыл дверь.";
    const opening = firstClosedScene(raw);
    const saved = parseProse(storyText(raw));
    expect(opening?.text).toBe("Антон нашёл ключ .");
    expect(saved.scenes[0]?.text).toBe(opening?.text);
    expect(saved.title).toBe("Тайна");
  });
  it("cleans old and streaming Morfey journal entries, not caller messages or stored history", () => {
    const world = createDemoWorld();
    world.stories = [];
    const messages: ParentMessage[] = [
      { id: "p", role: "user", parts: [{ type: "text", text: "Привет 🙂" }] },
      { id: "m", role: "assistant", parts: [{ type: "text", text: "Я рядом 🌙" }] },
    ];
    const voices = [{ id: "v", caller_text: "", created_at: "2027-01-01T10:00:00Z", transcript: [
      { role: "assistant" as const, text: "Привет 🌙 Антон", createdAt: "2027-01-01T10:00:00Z" },
      { role: "user" as const, text: "Да 🙂", createdAt: "2027-01-01T10:00:01Z" },
    ] }];
    const journal = buildJournal(messages, voices, [], world);
    expect(journal.filter((entry) => entry.author === "sphere").map((entry) => entry.text))
      .toEqual(["Я рядом", "Привет Антон"]);
    expect(journal.find((entry) => entry.author === "parent")?.text).toBe("Привет 🙂");
    expect(journal.find((entry) => entry.author === "child")?.text).toBe("Да 🙂");
    expect(messages[1]?.parts[0]).toEqual({ type: "text", text: "Я рядом 🌙" });
    expect(voices[0]?.transcript[0]?.text).toBe("Привет 🌙 Антон");
  });
});