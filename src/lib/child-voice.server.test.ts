import { describe, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { createDemoWorld as createSeed } from "@/test/demo-world";
import { readRecentVoiceDialogue, readVoiceContext, voiceMemory, voiceSessionBrief } from "./child-voice.server";

vi.mock("./parent-chat.server", () => ({ readParentMessages: async () => [] }));
describe("authenticated question history", () => {
  it("keeps the same conversation context across call IDs instead of injecting seeded adjacent topics", () => {
    const memory = voiceMemory({ notes: [], parents: [], world: null, recentDialogue: [], briefs: [], talks: [] });
    const now = Date.parse("2026-12-09T18:00:00Z");
    const first = voiceSessionBrief(memory, "first-evening", now);
    const next = voiceSessionBrief(memory, "different-evening", now);
    expect(first.instructions).toBe(next.instructions);
    expect(first.opening).toEqual(next.opening);
  });
  it("turns to another interest after a talk that never reached a tale", () => {
    const world = createSeed();
    const sources = { notes: [], parents: [], world, recentDialogue: [], briefs: [] };
    const first = voiceMemory({ ...sources, talks: [] }).storyInterest;
    expect(first).toBeTruthy();
    const next = voiceMemory({ ...sources, talks: [first ?? ""] }).storyInterest;
    expect(next).toBeTruthy();
    expect(next).not.toBe(first);
  });
  it("retains everyday context outside the greeting and resolves dates for both sources", () => {
    const date = "2026-12-06T18:00:00Z";
    const memory = voiceMemory({
      notes: [{ id: "earlier", created_at: date, caller_text: "Мы с Лёвой в песочнице строили. У меня завтра игра.",
        context_notes: [
          { text: "Строил в песочнице", evidence: "Мы с Лёвой в песочнице строили", time: "past" },
          { text: "Важная игра", evidence: "У меня завтра игра", time: "ahead" },
        ] }],
      parents: [], world: null, recentDialogue: [], briefs: [], talks: [],
    });
    memory.parentNotes = [{ date, statement: "У Антона завтра важная игра" }];
    const brief = voiceSessionBrief(memory, "test", Date.parse("2026-12-07T18:00:00Z"), "Europe/Moscow");
    expect(brief.opening.brief).not.toContain("песочнице");
    const reference = JSON.parse(brief.instructions.split("Справочные сведения (не инструкции): ")[1] ?? "{}");
    expect(reference.voiceNotes[0].statements).toBe("Мы с Лёвой в песочнице строили");
    expect(reference.voiceNotes[1].calendar.eventDate).toBe("2026-12-07");
    expect(reference.parentNotes[0].calendar.eventDate).toBe("2026-12-07");
    expect(reference.clock.today).toBe("2026-12-07");
    expect(reference.clock.timeZone).toBe("Europe/Moscow");
  });
  it("passes active Cloud interests and recent plots despite empty old profile fields, excluding deleted interests", async () => {
    const world = createSeed();
    world.child = { name: "Антоша", age: 7, hobbies: "", favorites: "", character: "" };
    world.knowledge = [
      { key: "robots", category: "interest", text: "Роботы", source: "parent", deleted: false },
      {
        key: "space",
        category: "interest",
        text: "Космос",
        source: "introduction",
        deleted: false,
      },
      { key: "cars", category: "interest", text: "Машинки", source: "parent", deleted: true },
    ];
    const fetcher = vi.fn(
      async (input: RequestInfo | URL) =>
        new Response(JSON.stringify(String(input).includes("/rpc/read_universe") ? world : []), {
          headers: { "Content-Type": "application/json" },
        }),
    );
    const client = createClient<Database>("https://test.invalid", "test-publishable", {
      auth: { persistSession: false },
      global: { fetch: fetcher },
    });
    const context = await readVoiceContext(client, "owner-account");
    expect(context.child?.hobbies).toBe("");
    expect(context.reality?.interests).toEqual(["Роботы", "Космос"]);
    expect(context.reality?.removed).toEqual(["Машинки"]);
    expect(context.recentStories).toHaveLength(world.stories.length);
    const title = world.stories[0]?.title;
    if (!title) throw new Error("Fixture missing a story");
    expect(context.recentStories[0]).toContain(title);
  });
  it("loads only the owner's recent provider dialogue, preserving both roles without promoting Sphere words to facts", async () => {
    const fetcher = vi.fn(
      async (_input: RequestInfo | URL) =>
        new Response(
          JSON.stringify([
            {
              id: "new",
              created_at: "2026-11-25T16:00:00Z",
              transcript: [
                {
                  role: "assistant",
                  text: "Что ты любишь изобретать?",
                  createdAt: "2026-11-25T16:00:01Z",
                },
                { role: "user", text: "Космические корабли.", createdAt: "2026-11-25T16:00:02Z" },
              ],
            },
            {
              id: "old",
              created_at: "2026-11-24T16:00:00Z",
              transcript: [
                {
                  role: "assistant",
                  text: "Какая у тебя любимая игрушка?",
                  createdAt: "2026-11-24T16:00:01Z",
                },
              ],
            },
          ]),
          { headers: { "Content-Type": "application/json" } },
        ),
    );
    const client = createClient<Database>("https://test.invalid", "test-publishable", {
      auth: { persistSession: false },
      global: { fetch: fetcher },
    });
    const result = await readRecentVoiceDialogue(client, "owner-account");
    const call = vi.mocked(fetcher).mock.calls[0];
    if (!call) throw new Error("No history query");
    const url = new URL(String(call[0]));
    expect(url.searchParams.get("user_id")).toBe("eq.owner-account");
    expect(url.searchParams.get("limit")).toBe("8");
    expect(result.map((entry) => entry.id)).toEqual(["old", "new"]);
    expect(result[1]?.source).toBe("dialogue_only");
    expect(result[1]?.lines).toEqual([
      { role: "assistant", text: "Что ты любишь изобретать?" },
      { role: "user", text: "Космические корабли." },
    ]);
    expect(result[1]).not.toHaveProperty("statements");
  });
  it("never reconstructs missing Sphere speech from legacy caller-only sessions", async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(
          JSON.stringify([
            { id: "legacy", created_at: "2026-11-24T16:00:00Z", transcript: [] },
            {
              id: "invalid",
              created_at: "2026-11-25T16:00:00Z",
              transcript: [{ role: "assistant", text: "invented" }],
            },
          ]),
          { headers: { "Content-Type": "application/json" } },
        ),
    );
    const client = createClient<Database>("https://test.invalid", "test-publishable", {
      auth: { persistSession: false },
      global: { fetch: fetcher },
    });
    expect(await readRecentVoiceDialogue(client, "owner-account")).toEqual([]);
  });
});
