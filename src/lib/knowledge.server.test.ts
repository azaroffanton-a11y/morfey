import { beforeEach, describe, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { createDemoWorld as createSeed } from "@/test/demo-world";
import { captureVoiceKnowledge, extractKnowledge, extractMemory } from "./knowledge.server";
const mocks = vi.hoisted(() => ({ generate: vi.fn(), claim: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ generateChatCompletion: mocks.generate }));
vi.mock("@/integrations/supabase/client.server", () => {
  const chain = {
    update: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    neq: vi.fn(() => chain),
    select: vi.fn(() => chain),
    maybeSingle: mocks.claim,
  };
  return { supabaseAdmin: { from: vi.fn(() => chain) } };
});
function result(tags: { kind: string; text: string; evidence?: string }[]) {
  return {
    choices: [
      {
        finish_reason: "stop",
        message: {
          content: JSON.stringify({
            tags: tags.map((tag) => ({ ...tag, evidence: tag.evidence ?? tag.text })),
          }),
        },
      },
    ],
  };
}
beforeEach(() => {
  vi.clearAllMocks();
});
describe("knowledge extraction", () => {
  it("keeps today's film viewing as context and Future as an independent interest", async () => {
    const event = "Сегодня я смотрел фильм назад в будущее";
    mocks.generate.mockResolvedValue({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              knowledgeTags: [{ kind: "theme", text: "Будущее", evidence: "Будущее" }],
              contextNotes: [{ text: event, evidence: event }],
            }),
          },
        },
      ],
    });
    const memory = await extractMemory(`${event}\nБудущее`, null, undefined, undefined, [
      event,
      "Будущее",
    ]);
    expect(memory.tags.map(({ category, text }) => ({ category, text }))).toEqual([
      { category: "interest", text: "Будущее" },
    ]);
    expect(memory.contextNotes).toEqual([{ text: event, evidence: event }]);
  });
  it("recovery remains context and never enters the lasting tags", async () => {
    mocks.generate.mockResolvedValue({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              knowledgeTags: [],
              contextNotes: [{ text: "Выздоровел", evidence: "Я уже выздоровел" }],
            }),
          },
        },
      ],
    });
    const memory = await extractMemory("Я уже выздоровел", null);
    expect(memory.tags).toEqual([]);
    expect(memory.contextNotes).toEqual([{ text: "Выздоровел", evidence: "Я уже выздоровел" }]);
  });
  it("rejects context supported only by a Sphere statement", async () => {
    mocks.generate.mockResolvedValue({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              knowledgeTags: [],
              contextNotes: [{ text: "Выздоровел", evidence: "Ты выздоровел" }],
            }),
          },
        },
      ],
    });
    expect(
      (await extractMemory("Сфера: Ты выздоровел\nРебёнок: Привет", null)).contextNotes,
    ).toEqual([]);
  });
  it("a liked toy is saved as a fact and only a theme as an interest", async () => {
    mocks.generate.mockResolvedValue(
      result([
        { kind: "thing", text: "Машинки на пульте управления" },
        { kind: "theme", text: "Космос", evidence: "Я люблю космос" },
      ]),
    );
    const tags = await extractKnowledge(
      "Ребёнок: Мне нравятся больше всего... Машинки на пульте управления\nРебёнок: Я люблю космос",
      null,
    );
    expect(tags.map((t) => [t.category, t.text])).toEqual([
      ["fact", "Машинки на пульте управления"],
      ["interest", "Космос"],
    ]);
  });
  it("a parent command keeps its own category whatever the detail is", async () => {
    mocks.generate.mockResolvedValue(result([{ kind: "thing", text: "поезда" }]));
    const tags = await extractKnowledge("поезда", createSeed(), {
      label: "Добавить интерес",
      category: "interest",
    });
    expect(tags.map((t) => t.category)).toEqual(["interest"]);
  });
  it("asks the extraction model what a detail is, not which tab it belongs to", async () => {
    mocks.generate.mockResolvedValue(result([]));
    await extractKnowledge("У меня есть собака Бим.", createSeed());
    const prompt = String(mocks.generate.mock.calls[0]?.[0]?.messages?.[0]?.content);
    expect(prompt).toContain("person|pet|thing|place|activity|skill|trait|theme");
    expect(prompt).not.toMatch(/character|location|artifact/);
  });
  it("does not allow a parent fact command to add invented universe characters", async () => {
    mocks.generate.mockResolvedValue(
      result([
        { kind: "thing", text: "Любимая игрушка — белая машинка" },
        { kind: "character", text: "Робот Бип" },
      ]),
    );
    const tags = await extractKnowledge("Любимая игрушка — белая машинка", createSeed(), {
      label: "Добавить факт",
      category: "fact",
    });
    expect(tags.map((t) => [t.category, t.text])).toEqual([
      ["fact", "Любимая игрушка — белая машинка"],
    ]);
  });
  it("saves neither a duplicate interest nor a fairy-tale friend from a voice conversation", async () => {
    const world = createSeed();
    world.knowledge = [
      { key: "space", category: "interest", text: "космос", source: "parent", deleted: false },
    ];
    mocks.generate.mockResolvedValue(
      result([
        { kind: "theme", text: "космос", evidence: "Я люблю космос." },
        {
          kind: "character",
          text: "Друг Робот Бип",
          evidence: "Пусть моим другом будет Робот Бип.",
        },
      ]),
    );
    const tags = await extractKnowledge(
      "Ребёнок: Я люблю космос. Пусть моим другом будет Робот Бип.",
      world,
    );
    expect(tags).toEqual([]);
  });
  it("does not restore parent-deleted facts through voice extraction", async () => {
    const world = createSeed();
    world.knowledge = [
      {
        key: "deleted",
        category: "fact",
        text: "Любимая игрушка — белая машинка",
        deleted: true,
        source: "parent",
      },
    ];
    mocks.generate.mockResolvedValue(
      result([{ kind: "thing", text: "Любимая игрушка — белая машинка" }]),
    );
    expect(await extractKnowledge("Ребёнок: машинка белая", world)).toEqual([]);
  });
  it("keeps the tags when the model answers with a bare list or a fenced block", async () => {
    const tags = [{ kind: "theme", text: "поезда", evidence: "мне понравился поезд" }];
    for (const content of [
      JSON.stringify(tags),
      "```json\n" + JSON.stringify({ tags }) + "\n```",
    ]) {
      mocks.generate.mockResolvedValue({
        choices: [{ finish_reason: "stop", message: { content } }],
      });
      const saved = await extractKnowledge("Ребёнок: мне понравился поезд", null);
      expect(saved.map((t) => [t.category, t.text])).toEqual([["interest", "Поезда"]]);
    }
  });
  it("does not run another model call when the voice session is already claimed", async () => {
    mocks.claim.mockResolvedValue({ data: null, error: null });
    const client = createClient<Database>("https://test.invalid", "public-test-key", {
      auth: { persistSession: false },
    });
    await captureVoiceKnowledge(client, "owner", "call");
    expect(mocks.claim).toHaveBeenCalledTimes(1);
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it("extracts memory tags with the low-cost model instead of the flagship", async () => {
    mocks.generate.mockResolvedValue(result([]));
    await extractKnowledge("Ребёнок: привет", createSeed());
    expect(mocks.generate).toHaveBeenCalledWith(
      expect.objectContaining({ model: "google/gemini-3.1-flash-lite" }),
      expect.anything(),
    );
  });
});
