import { beforeEach, describe, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { createDemoWorld as createSeed } from "@/test/demo-world";
import {
  captureVoiceKnowledge,
  extractKnowledge,
  extractMemory,
  settleVoiceKnowledge,
} from "./knowledge.server";
const mocks = vi.hoisted(() => ({ generate: vi.fn(), claim: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ generateChatCompletion: mocks.generate }));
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
      (await extractMemory("Морфей: Ты выздоровел\nРебёнок: Привет", null)).contextNotes,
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
  it("lets a parent command save again what was deleted earlier, while a child's words do not restore it", async () => {
    const world = createSeed();
    world.knowledge = [
      { key: "old", text: "Банка с чипами", category: "fact", source: "parent", deleted: true },
    ];
    mocks.generate.mockResolvedValue(result([{ kind: "thing", text: "Банка с чипами" }]));
    const added = await extractKnowledge("Банка с чипами", world, {
      label: "Добавить факт",
      category: "fact",
    });
    expect(added.map((t) => [t.category, t.text, t.deleted])).toEqual([
      ["fact", "Банка с чипами", false],
    ]);
    const request = mocks.generate.mock.calls[0]?.[0];
    expect(JSON.parse(String(request?.messages?.[1]?.content)).currentKnowledge.removed).toBeUndefined();
    expect(String(request?.messages?.[0]?.content)).not.toContain("не восстанавливай удаления");
    expect(await extractKnowledge("У меня есть банка с чипами", world)).toEqual([]);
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
    vi.spyOn(client, "rpc").mockImplementation(mocks.claim as never);
    await captureVoiceKnowledge(client, "owner", "call");
    expect(mocks.claim).toHaveBeenCalledTimes(1);
    expect(mocks.claim).toHaveBeenCalledWith("claim_voice_knowledge", {
      p_run: "call",
      p_before_story: false,
    });
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it("lets the story go on when saving the talk's memory never answers", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const client = createClient<Database>("https://test.invalid", "public-test-key", {
      auth: { persistSession: false },
    });
    // The backend accepts the claim and stays silent.
    vi.spyOn(client, "rpc").mockImplementation((() => new Promise(() => {})) as never);
    await expect(settleVoiceKnowledge(client, "owner", "call", 30)).resolves.toEqual([]);
    expect(log).toHaveBeenCalledWith("Story knowledge wait exceeded", { limitMs: 30 });
    log.mockRestore();
  });
  it("extracts memory tags with the low-cost model instead of the flagship", async () => {
    mocks.generate.mockResolvedValue(result([]));
    await extractKnowledge("Ребёнок: привет", createSeed());
    expect(mocks.generate).toHaveBeenCalledWith(
      expect.objectContaining({ model: "google/gemini-3.8-flash" }),
      expect.anything(),
    );
  });
  const answer = (statements: object[]) => ({
    choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ statements }) } }],
  });
  it("keeps a one-off game as context and drops the interest the model only guessed", async () => {
    const said = "Я сегодня у бабушки строил железную дорогу на полу";
    mocks.generate.mockResolvedValue(
      answer([
        { evidence: said, holds: "moment", time: "past", text: "Строил железную дорогу у бабушки" },
        {
          evidence: said,
          holds: "lasting",
          basis: "guessed",
          kind: "theme",
          text: "Железная дорога",
        },
        {
          evidence: said,
          holds: "lasting",
          basis: "guessed",
          kind: "thing",
          text: "Железная дорога",
        },
        { evidence: "у бабушки", holds: "lasting", basis: "said", kind: "person", text: "Бабушка" },
      ]),
    );
    const memory = await extractMemory(said, null, undefined, undefined, [said]);
    expect(memory.tags.map(({ category, text }) => [category, text])).toEqual([
      ["fact", "Бабушка"],
    ]);
    expect(memory.contextNotes).toEqual([
      { text: "Строил железную дорогу у бабушки", evidence: said, time: "past" },
    ]);
  });
  it("treats what lies ahead and what holds today as context, whatever the tense", async () => {
    const plan = "В ближайшие выходные я поеду на дачу";
    const tonight = "Я сегодня ложусь спать у бабушки с дедушкой";
    mocks.generate.mockResolvedValue(
      answer([
        { evidence: plan, holds: "moment", time: "ahead", text: "В выходные поедет на дачу" },
        { evidence: tonight, holds: "moment", time: "now", text: "Сегодня ночует у бабушки" },
      ]),
    );
    const memory = await extractMemory(`${plan}\n${tonight}`, null, undefined, undefined, [
      plan,
      tonight,
    ]);
    expect(memory.tags).toEqual([]);
    expect(memory.contextNotes.map((note) => note.time)).toEqual(["ahead", "now"]);
  });
  it("saves what the child himself states as lasting: a regular activity and a stated interest", async () => {
    const pool = "По средам я хожу в бассейн";
    const trains = "Мне так нравятся поезда";
    mocks.generate.mockResolvedValue(
      answer([
        {
          evidence: pool,
          holds: "lasting",
          basis: "said",
          kind: "activity",
          text: "Бассейн по средам",
        },
        { evidence: trains, holds: "lasting", basis: "said", kind: "theme", text: "Поезда" },
      ]),
    );
    const memory = await extractMemory(`${pool}\n${trains}`, null, undefined, undefined, [
      pool,
      trains,
    ]);
    expect(memory.tags.map(({ category, text }) => [category, text])).toEqual([
      ["fact", "Бассейн по средам"],
      ["interest", "Поезда"],
    ]);
  });
  it("keeps one note for an episode told in pieces", async () => {
    const said = "Мы ходили в зоопарк и там был жираф";
    mocks.generate.mockResolvedValue(
      answer([
        { evidence: "там был жираф", holds: "moment", time: "past", text: "Жираф" },
        { evidence: said, holds: "moment", time: "past", text: "Ходили в зоопарк" },
      ]),
    );
    const memory = await extractMemory(said, null, undefined, undefined, [said]);
    expect(memory.contextNotes.map((note) => note.text)).toEqual(["Ходили в зоопарк"]);
  });
});

describe("make-believe is never lasting real-life knowledge", () => {
  it("keeps play explicitly imagined and separate from real-life tags", async () => {
    const { sortedStatements } = await import("./knowledge.server");
    const sorted = sortedStatements([
      { evidence: "у меня дома живёт дракон", nature: "pretend", holds: "lasting", basis: "said", kind: "pet", text: "Дракон" },
      { evidence: "я был диспетчером", nature: "pretend", holds: "moment", time: "past", text: "Был диспетчером" },
      { evidence: "моя сестра Амина", nature: "real", holds: "lasting", basis: "said", kind: "person", text: "Сестра Амина" },
    ]);
    expect(sorted.tags).toEqual([{ kind: "person", text: "Сестра Амина", evidence: "моя сестра Амина" }]);
    expect(sorted.contextNotes).toEqual([
      { text: "Дракон", evidence: "у меня дома живёт дракон", imagined: true },
      { text: "Был диспетчером", evidence: "я был диспетчером", imagined: true },
    ]);
  });
});
