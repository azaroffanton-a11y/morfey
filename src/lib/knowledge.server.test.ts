import { beforeEach, describe, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { createDemoWorld as createSeed } from "@/test/demo-world";
import { captureVoiceKnowledge, extractKnowledge } from "./knowledge.server";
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
function result(tags: { category: string; text: string; evidence?: string }[]) {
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
  it("offers the extraction model only the fact and interest categories", async () => {
    mocks.generate.mockResolvedValue(result([]));
    await extractKnowledge("У меня есть собака Бим.", createSeed());
    const prompt = String(mocks.generate.mock.calls[0]?.[0]?.messages?.[0]?.content);
    expect(prompt).toContain("fact|interest");
    expect(prompt).not.toMatch(/character|location|artifact/);
  });
  it("does not allow a parent fact command to add invented universe characters", async () => {
    mocks.generate.mockResolvedValue(
      result([
        { category: "fact", text: "Любимая игрушка — белая машинка" },
        { category: "character", text: "Робот Бип" },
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
        { category: "interest", text: "космос", evidence: "Я люблю космос." },
        {
          category: "character",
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
      result([{ category: "fact", text: "Любимая игрушка — белая машинка" }]),
    );
    expect(await extractKnowledge("Ребёнок: машинка белая", world)).toEqual([]);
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
