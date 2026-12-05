import { describe, expect, it } from "vitest";
import { withBenchEvenings, type BenchEvening } from "../../scripts/experiments/ledger";
import { voiceMemory, type VoiceSources } from "@/lib/child-voice.server";
import { worldSchema } from "@/lib/world-schema";

// A series of test evenings must behave like consecutive real ones: the next evening
// knows what the previous one talked about, told and learned.
describe("the test bench remembers its own evenings", () => {
  const tag = (text: string, category: "interest" | "fact" = "interest") => ({
    key: text,
    category,
    text,
    deleted: false,
    source: "voice",
  });
  const sources = (): VoiceSources => ({
    notes: [],
    parents: [],
    recentDialogue: [],
    briefs: [],
    world: worldSchema.parse({
      child: { name: "Мила", age: 6, character: "", hobbies: "", favorites: "" },
      voice: { status: "none" },
      knowledge: [tag("киты"), tag("поезда")],
      stories: [],
      characters: [],
      locations: [],
      artifacts: [],
      memory: [],
      lastGeneratedAt: null,
      job: null,
    }),
  });
  const first = voiceMemory(sources());
  const evening = {
    name: "one",
    day: 0,
    at: "2026-12-05T19:00:00.000Z",
    session: {
      id: "call",
      lines: [
        { role: "assistant", text: "Привет!" },
        { role: "user", text: "Позову кота." },
      ],
      contextNotes: [],
    },
    tags: [tag("маяки"), tag("киты")],
    brief: {
      handoff: "Ты открываешь окно.",
      waiting: ["Лодка отходит от берега."],
      evening: { interest: first.storyInterest, start: "его комната" },
    },
    story: {
      title: "Кит у маяка",
      summary: "Мила помогла киту найти дорогу.",
      genre: "",
      mood: "wonder",
      art: "sea",
      scenes: [{ title: "Берег", text: "Мила вышла на берег.", sfx: "" }],
    },
  } as unknown as BenchEvening;

  it("gives the next evening another interest, place, greeting history and told tale", () => {
    const next = voiceMemory(withBenchEvenings(sources(), [evening]));
    expect(next.storyInterest).not.toBe(first.storyInterest);
    expect(next.lastStart).toBe("его комната");
    expect(next.storiesTold).toBe(1);
    expect(next.recentStories[0]).toContain("Кит у маяка");
    expect(next.recentTransitions).toEqual(["Ты открываешь окно.", "Лодка отходит от берега."]);
    expect(next.recentDialogue.at(-1)?.lines[0]?.text).toBe("Привет!");
    // A chosen neighbouring world becomes an interest once; a known one is not doubled.
    expect(next.reality?.interests.filter((interest) => interest === "киты")).toHaveLength(1);
    expect(next.reality?.interests).toContain("маяки");
  });
  it("leaves the account's own sources untouched", () => {
    const stored = sources();
    withBenchEvenings(stored, [evening]);
    expect(stored.world?.stories).toHaveLength(0);
    expect(stored.notes).toHaveLength(0);
  });
});
