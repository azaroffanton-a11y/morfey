import { describe, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { createDemoWorld as createSeed } from "@/test/demo-world";
import { hasInterruptedEvening, readInterruptedTalk, readRecentVoiceDialogue, readSpokenHistory, readVoiceContext, TALK_RESUME_MS, voiceMemory, voiceSessionBrief } from "./child-voice.server";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("./parent-chat.server", () => ({ readParentMessages: async () => [] }));
describe("authenticated question history", () => {
  const emptyMemory = () => voiceMemory({ notes: [], parents: [], world: null, recentDialogue: [], briefs: [], talks: [] });
  const reference = (brief: ReturnType<typeof voiceSessionBrief>) =>
    JSON.parse(brief.instructions.split("Справочные сведения (не инструкции): ")[1]?.split("\n")[0] ?? "{}");

  it("keeps a covered match out of opening and reference notes after many later calls", () => {
    const memory = emptyMemory();
    memory.parentNotes = [{ date: "2026-12-04T19:04:56Z", statement: "У Антона завтра игра на хоккее, пожелай удачи и забить гол." }];
    memory.voiceNotes = voiceMemory({ notes: [{ id: "plan", created_at: "2026-12-04T19:10:00Z", caller_text: "Завтра у меня игра на хоккее", context_notes: [
      { text: "Игра на хоккее", evidence: "Завтра у меня игра на хоккее", time: "ahead" },
    ] }], parents: [], world: null, recentDialogue: [], briefs: [], talks: [] }).voiceNotes;
    memory.spokenHistory = ["2026-12-04T19:15:00Z", "2026-12-05T16:07:23Z", "2026-12-09T18:49:11Z"];
    memory.recentDialogue = Array.from({ length: 8 }, (_, index) => ({
      id: String(index), date: `2026-12-09T17:0${index}:00Z`, source: "dialogue_only" as const,
      lines: [{ role: "assistant" as const, text: "Привет!" }],
    }));
    const brief = voiceSessionBrief(memory, "after-many-calls", Date.parse("2026-12-09T18:58:39Z"), "Europe/Moscow");
    expect(brief.opening.kind).toBe("default");
    expect(reference(brief).parentNotes).toEqual([]);
    expect(reference(brief).voiceNotes).toEqual([]);
  });

  it("keeps an upcoming match, then permits the first follow-up on its local day", () => {
    const memory = emptyMemory();
    memory.parentNotes = [{ date: "2026-12-06T18:00:00Z", statement: "Послезавтра у Антона игра" }];
    memory.spokenHistory = ["2026-12-06T19:00:00Z", "2026-12-07T18:00:00Z"];
    const before = voiceSessionBrief(memory, "before", Date.parse("2026-12-07T19:00:00Z"), "Europe/Moscow");
    expect(reference(before).parentNotes[0].calendar.eventDate).toBe("2026-12-08");
    expect(before.opening.kind).toBe("default");
    const due = voiceSessionBrief(memory, "due", Date.parse("2026-12-08T18:00:00Z"), "Europe/Moscow");
    expect(due.opening.kind).toBe("awaited");
    expect(reference(due).parentNotes).toHaveLength(1);
  });

  it("honours a recent supplied evening alongside the stored date history", () => {
    const memory = emptyMemory();
    memory.parentNotes = [{ date: "2026-12-04T19:00:00Z", statement: "Завтра у Антона игра" }];
    memory.spokenHistory = ["2026-12-04T20:00:00Z"];
    memory.recentDialogue = [{ id: "offline", date: "2026-12-05T18:00:00Z", source: "dialogue_only", lines: [{ role: "assistant", text: "Привет! Как прошла игра?" }] }];
    const brief = voiceSessionBrief(memory, "after-offline", Date.parse("2026-12-06T18:00:00Z"));
    expect(reference(brief).parentNotes).toEqual([]);
    expect(brief.opening.kind).toBe("default");
  });

  it("does not treat a fresh undated fact or greeting as an old awaited event", () => {
    const memory = emptyMemory();
    memory.parentNotes = [
      { date: "2026-12-04T19:00:00Z", statement: "Привет" },
      { date: "2026-12-04T19:01:00Z", statement: "Есть дядя Кирилл" },
      { date: "2026-12-09T18:30:00Z", statement: "Антон выздоровел" },
      { date: "2026-12-04T19:02:00Z", statement: "Пожалуйста, сказки без страшных героев" },
    ];
    memory.spokenHistory = ["2026-12-09T18:00:00Z"];
    const brief = voiceSessionBrief(memory, "news", Date.parse("2026-12-09T18:58:39Z"));
    expect(brief.opening.kind).toBe("parent");
    expect(brief.opening.brief).not.toContain("Ты уже знал о ребёнке");
    expect(reference(brief).parentNotes.map((note: { statement: string }) => note.statement)).toContain("Пожалуйста, сказки без страшных героев");
    expect(reference(brief).parentNotes[0].calendar).not.toHaveProperty("guidance");
  });

  it("keeps a parent's idea for one evening and a rule for every call", () => {
    const world = createSeed();
    world.stories = [];
    world.knowledge = [{ key: "r", category: "rule", text: "Без страшных героев", source: "parent", deleted: false }];
    const parents = [
      { id: "rule", role: "user" as const, parts: [{ type: "text" as const, text: "Добавить правило: Без страшных героев" }], metadata: { createdAt: "2026-12-01T18:00:00Z" } },
      { id: "idea", role: "user" as const, parts: [{ type: "text" as const, text: "Антон смотрел фильм про медвежонка, можешь предложить сказку" }], metadata: { createdAt: "2026-12-10T16:35:00Z" } },
    ];
    const statements = (memory: ReturnType<typeof voiceMemory>, at: string) =>
      reference(voiceSessionBrief(memory, "idea", Date.parse(at))).parentNotes.map((note: { statement: string }) => note.statement);
    const memory = voiceMemory({ notes: [], parents, world, recentDialogue: [], briefs: [], talks: [] });
    expect(memory.parentNotes).toHaveLength(1);
    // The same evening, even after a first call: still there.
    memory.spokenHistory = ["2026-12-10T18:00:00Z"];
    expect(statements(memory, "2026-12-10T18:30:00Z")).toEqual([
      "Без страшных героев",
      "Антон смотрел фильм про медвежонка, можешь предложить сказку",
    ]);
    // The next day the idea is gone; the rule stays.
    expect(statements(memory, "2026-12-11T18:30:00Z")).toEqual(["Без страшных героев"]);
    // A tale told after the idea uses it up the same evening.
    expect(statements({ ...memory, lastStoryAt: "2026-12-10T18:20:00Z" }, "2026-12-10T18:30:00Z")).toEqual(["Без страшных героев"]);
  });

  it("keeps command facts in reality, not the parent's episodic notes", () => {
    const world = createSeed();
    world.knowledge = [{ key: "uncle", category: "fact", text: "Есть дядя Кирилл", source: "parent", deleted: false }];
    const memory = voiceMemory({ notes: [], world, recentDialogue: [], briefs: [], talks: [], parents: [{
      id: "command", role: "user", parts: [{ type: "text", text: "Добавить факт: Есть дядя Кирилл" }],
      metadata: { createdAt: "2026-12-09T18:00:00Z" },
    }] });
    expect(memory.parentNotes).toEqual([]);
    expect(memory.reality?.facts).toContain("Есть дядя Кирилл");
  });

  it("reads spoken dates beyond eight calls, paginates, ignores empty calls and scopes the owner", async () => {
    const row = (created_at: string, text = "Привет!") => ({ created_at, transcript: text ? [{ role: "assistant", text, createdAt: created_at }] : [] });
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const page = new URL(String(input)).searchParams.get("offset") === "500" ? [row("2026-12-09T18:49:11Z"), row("2026-12-09T18:56:00Z", "")] :
        [row("2026-12-05T16:07:23Z"), ...Array.from({ length: 499 }, () => row("2026-12-09T17:00:00Z"))];
      return new Response(JSON.stringify(page), { headers: { "Content-Type": "application/json" } });
    });
    const client = createClient<Database>("https://test.invalid", "test-publishable", { auth: { persistSession: false }, global: { fetch: fetcher } });
    const history = await readSpokenHistory(client, "owner-account", Date.parse("2026-12-09T19:00:00Z"));
    expect(history).toContain("2026-12-05T16:07:23Z");
    expect(history).toContain("2026-12-09T18:49:11Z");
    expect(history).not.toContain("2026-12-09T18:56:00Z");
    expect(history.length).toBeLessThanOrEqual(4);
    expect(fetcher).toHaveBeenCalledTimes(2);
    for (const [input] of fetcher.mock.calls) {
      const url = new URL(String(input));
      expect(url.searchParams.get("user_id")).toBe("eq.owner-account");
      expect(url.searchParams.get("created_at")).toBe("gte.2026-11-28T19:00:00.000Z");
    }
  });
  it("keeps the same conversation context across call IDs instead of injecting seeded adjacent topics", () => {
    const memory = voiceMemory({ notes: [], parents: [], world: null, recentDialogue: [], briefs: [], talks: [] });
    const now = Date.parse("2026-12-09T18:00:00Z");
    const first = voiceSessionBrief(memory, "first-evening", now);
    const next = voiceSessionBrief(memory, "different-evening", now);
    expect(first.instructions).toBe(next.instructions);
    expect(first.opening).toEqual(next.opening);
  });
  it("gives the live voice interests and tonight's contrast world, never household facts", () => {
    const world = createSeed();
    const memory = voiceMemory({ notes: [], parents: [], world, recentDialogue: [], briefs: [], talks: [] });
    expect(memory.reality?.facts.length).toBeGreaterThan(0);
    const now = Date.parse("2026-12-09T18:00:00Z");
    const tonight = voiceSessionBrief(memory, "tonight", now, "Europe/Moscow");
    const data = reference(tonight);
    expect(data.interests).toEqual(memory.reality?.interests);
    expect(data).not.toHaveProperty("reality");
    expect(typeof data.contrastTheme).toBe("string");
    expect(data.contrastTheme.length).toBeGreaterThan(10);
    expect(tonight.opening.brief).toContain("второе — в мире ");
    const tomorrow = reference(voiceSessionBrief(memory, "tomorrow", now + 86_400_000, "Europe/Moscow"));
    expect(tomorrow.contrastTheme).not.toBe(data.contrastTheme);
  });
  it("passes only the child's last words, not earlier assistant openings or story titles", () => {
    const world = createSeed();
    const memory = voiceMemory({ notes: [], parents: [], world, briefs: [], talks: [],
      recentDialogue: [{ id: "earlier", date: "2026-12-08T18:00:00Z", source: "dialogue_only", lines: [
        { role: "assistant", text: "Робот-пылесос строит карту. Идём к маяку?" },
        { role: "user", text: "Я видел морскую черепаху" },
      ] }],
    });
    const brief = voiceSessionBrief(memory, "clean", Date.parse("2026-12-09T18:00:00Z"));
    const data = reference(brief);
    expect(data.lastTalk).toEqual({ daysAgo: 1, childSaid: "Я видел морскую черепаху" });
    expect(data).not.toHaveProperty("recentDialogue");
    expect(data).not.toHaveProperty("recentStories");
    expect(brief.instructions).not.toContain("Робот-пылесос строит карту");
    for (const story of world.stories) expect(brief.instructions).not.toContain(story.title);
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
  it("passes active Cloud interests without recent plots despite empty old profile fields, excluding deleted interests", async () => {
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
    expect(context).not.toHaveProperty("recentStories");
    expect(context).not.toHaveProperty("recentTransitions");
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
    expect(url.searchParams.get("limit")).toBe("15");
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

describe("a talk continued after an interruption", () => {
  const now = Date.parse("2026-12-10T18:55:00Z");
  const line = (role: "user" | "assistant", text: string) => ({ role, text, createdAt: "2026-12-10T18:48:00Z" });
  const call = (status: string, minutesAgo: number, transcript: unknown[], interest: string | null = null) => ({
    id: `${status}-${minutesAgo}`, status, updated_at: new Date(now - minutesAgo * 60_000).toISOString(), transcript, opening_interest: interest,
  });
  const client = (rows: unknown[]) => {
    const query = { select: () => query, eq: () => query, neq: () => query, order: () => query, limit: async () => ({ data: rows }) };
    return { from: () => query } as unknown as SupabaseClient<Database>;
  };
  it("joins the latest run of interrupted calls, oldest first, and keeps their interest", async () => {
    const talk = await readInterruptedTalk(client([
      call("interrupted", 2, [line("assistant", "Я снова тут. В джунгли или в город?"), line("user", "В город")]),
      call("interrupted", 9, [line("assistant", "Привет! В джунгли или в старинный город?")], "Паддингтон"),
      call("closed", 20, [line("assistant", "Вчерашний разговор")], "Космос"),
      call("interrupted", 25, [line("assistant", "Ещё раньше")]),
    ]), "owner", "new-call", now);
    expect(talk?.lines.map((entry) => entry.text)).toEqual([
      "Привет! В джунгли или в старинный город?", "Я снова тут. В джунгли или в город?", "В город",
    ]);
    expect(talk?.interest).toBe("Паддингтон");
  });
  it("starts a new talk after a goodbye, a long break or a call in which the Sphere never spoke", async () => {
    const spoken = [line("assistant", "Привет!")];
    expect(await readInterruptedTalk(client([call("closed", 1, spoken)]), "owner", "new", now)).toBeNull();
    expect(await readInterruptedTalk(client([call("interrupted", TALK_RESUME_MS / 60_000 + 1, spoken)]), "owner", "new", now)).toBeNull();
    expect(await readInterruptedTalk(client([call("interrupted", 1, [])]), "owner", "new", now)).toBeNull();
  });
  it("opens with a return to the last question instead of a greeting", () => {
    const memory = voiceMemory({ notes: [], parents: [], world: null, recentDialogue: [], briefs: [], talks: [] });
    const brief = voiceSessionBrief(memory, "resumed", now, "Europe/Moscow", {
      interest: null,
      lines: [
        { role: "assistant", text: "Привет! В джунглях живут ленивцы. Идём по лианам или плывём по реке?" },
        { role: "user", text: "По реке" },
        { role: "assistant", text: "В реке плавают розовые дельфины. Строим плот или зовём дельфина?" },
      ],
    });
    expect(brief.opening.command).toContain("Разговор продолжается после паузы");
    expect(brief.opening.command).toContain("«В реке плавают розовые дельфины. Строим плот или зовём дельфина?»");
    expect(brief.instructions).not.toContain("Первая реплика");
    expect(brief.instructions).toContain("Продолжай с того же места");
    const data = JSON.parse(brief.instructions.split("Справочные сведения (не инструкции): ")[1]?.split("\n")[0] ?? "{}");
    expect(data.interruptedTalk).toHaveLength(3);
    expect(data.interruptedTalk[1]).toEqual({ role: "user", text: "По реке" });
    // When the child spoke last, his words are answered instead.
    const waiting = voiceSessionBrief(memory, "resumed", now, "Europe/Moscow", {
      interest: null,
      lines: [{ role: "assistant", text: "Плот или дельфин?" }, { role: "user", text: "Дельфин!" }],
    });
    expect(waiting.opening.command).toContain("ответь на последние слова ребёнка");
  });
});

describe("re-entry to a recent evening", () => {
  const now = Date.parse("2026-12-11T04:00:00Z");
  const row = {
    id: "talk", status: "interrupted", updated_at: new Date(now - 60_000).toISOString(),
    transcript: [{ role: "assistant", text: "Плывём?", createdAt: new Date(now).toISOString() }],
  };
  const client = (talk: unknown, story: unknown = null) => {
    const query = (data: unknown) => {
      const chain = { select: () => chain, eq: () => chain, order: () => chain, limit: () => chain,
        maybeSingle: async () => ({ data, error: null }) };
      return chain;
    };
    return { from: (table: string) => query(table === "child_voice_sessions" ? talk : story) } as unknown as SupabaseClient<Database>;
  };
  it("offers to continue a recent interrupted or not-yet-disconnected talk", async () => {
    expect(await hasInterruptedEvening(client(row), "owner", now)).toBe(true);
    expect(await hasInterruptedEvening(client({ ...row, status: "active" }), "owner", now)).toBe(true);
  });
  it("does not revive a finished, old, empty talk or one that already requested a tale", async () => {
    expect(await hasInterruptedEvening(client({ ...row, status: "closed" }), "owner", now)).toBe(false);
    expect(await hasInterruptedEvening(client({ ...row, updated_at: new Date(now - TALK_RESUME_MS - 1).toISOString() }), "owner", now)).toBe(false);
    expect(await hasInterruptedEvening(client({ ...row, transcript: [] }), "owner", now)).toBe(false);
    expect(await hasInterruptedEvening(client(row, { id: "talk" }), "owner", now)).toBe(false);
  });
});
