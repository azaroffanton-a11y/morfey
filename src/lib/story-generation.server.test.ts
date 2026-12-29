import { beforeEach, describe, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { createDemoWorld as createSeed } from "@/test/demo-world";
import { generateOwnedStory, storyCanonical } from "./story-generation.server";
import { confirmedBrief as prepareStoryBrief } from "@/test/story-intent-fixture";
import { childRealityContext } from "./knowledge";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  prose: vi.fn(),
  metadata: vi.fn(),
  audio: vi.fn(),
  remove: vi.fn(),
  settle: vi.fn(),
  selectFacts: vi.fn(),
}));
vi.mock("./knowledge.server", () => ({ settleVoiceKnowledge: mocks.settle }));
vi.mock("./story-facts.server", () => ({ selectStoryFacts: mocks.selectFacts }));
vi.mock("@lovable.dev/ai-gateway", () => ({
  streamMessage: vi.fn(async (...args: unknown[]) => {
    const response = await mocks.prose(...args);
    return (async function* () {
      for (const block of response.content) {
        const halfway = block.text.indexOf("## Часть 2");
        if (halfway > 0) {
          yield {
            type: "content_block_delta",
            delta: { type: "text_delta", text: block.text.slice(0, halfway + 12) },
          };
          await Promise.resolve();
          yield {
            type: "content_block_delta",
            delta: { type: "text_delta", text: block.text.slice(halfway + 12) },
          };
        } else
          yield { type: "content_block_delta", delta: { type: "text_delta", text: block.text } };
      }
      yield { type: "message_delta", delta: { stop_reason: response.stop_reason } };
    })();
  }),
  GatewayError: class extends Error {},
}));
vi.mock("./story-metadata.server", () => ({ extractStoryMetadata: mocks.metadata }));
vi.mock("./story-narration.server", () => ({ prepareNarrationAudio: mocks.audio }));
vi.mock("./parent-chat.server", () => ({ readParentMessages: async () => [] }));
vi.mock("./child-voice.server", () => ({ readVoiceNotes: async () => [] }));
const owner = {
  supabase: createClient<Database>("https://test.invalid", "test-public-key", {
    auth: { persistSession: false },
  }),
  userId: "account",
};
const prose =
  "# Сказка\n" +
  Array.from(
    { length: 7 },
    (_, i) =>
      `## Часть ${i + 1}\n${Array(143 - (i < 2 ? 1 : 0))
        .fill("слово")
        .join(" ")}`,
  ).join("\n"); // 999 body words, the real regression boundary.
const metadata = {
  summary: "Приключение",
  genre: "сказка",
  mood: "calm",
  art: "forest",
};
beforeEach(() => {
  vi.resetAllMocks();
  // Every database call, reads and writes alike, goes through the signed-in owner's client.
  vi.spyOn(owner.supabase, "rpc").mockImplementation(mocks.rpc as never);
  vi.spyOn(owner.supabase.storage, "from").mockReturnValue({
    remove: mocks.remove,
    createSignedUrl: async () => ({ data: null, error: null }),
  } as never);
  mocks.rpc.mockImplementation(async (name: string) => ({
    data:
      name === "claim_sphere_story" || name === "begin_story"
        ? "job"
        : name === "read_universe"
          ? { ...createSeed(), stories: [], lastGeneratedAt: null, job: null }
          : null,
    error: null,
  }));
  mocks.prose.mockResolvedValue({
    stop_reason: "end_turn",
    content: [{ type: "text", text: prose }],
  });
  mocks.metadata.mockResolvedValue(metadata);
  mocks.audio.mockResolvedValue("ready");
  mocks.settle.mockResolvedValue([]);
  mocks.selectFacts.mockResolvedValue({
    guards: ["Есть бабушка"],
    optional: [],
    input: ["Есть бабушка"],
    dropped: [],
    status: "selected",
  });
});
describe("what the author hears from parents", () => {
  it("is the standing rules only", () => {
    const world = createSeed();
    world.knowledge = [
      { key: "r", category: "rule", text: "Без страшных героев", source: "parent", deleted: false },
      { key: "f", category: "fact", text: "Есть самокат", source: "parent", deleted: false },
    ];
    const canonical = JSON.parse(storyCanonical(world, null, Date.parse("2026-12-10T18:00:00Z")));
    expect(canonical.parentNotes).toEqual(["Без страшных героев"]);
    expect(canonical.today).toBe("2026-12-10");
  });
});
describe("fast story preparation", () => {
  it("saves the tale once even when the memory claim stays silent", async () => {
    const actual = await vi.importActual<typeof import("./knowledge.server")>("./knowledge.server");
    mocks.settle.mockImplementation((client, user, run) =>
      actual.settleVoiceKnowledge(client, user, run, 30),
    );
    const originalRpc = mocks.rpc.getMockImplementation();
    mocks.rpc.mockImplementation((name: string, ...args: unknown[]) =>
      name === "claim_voice_knowledge"
        ? new Promise(() => {})
        : originalRpc?.(name, ...args),
    );
    await expect(generateOwnedStory(owner, { requestId: "request" })).resolves.toEqual({
      storyId: expect.any(String),
    });
    expect(mocks.prose).toHaveBeenCalledTimes(1);
    expect(mocks.audio).toHaveBeenCalledTimes(1);
    expect(mocks.metadata).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith(
      "finish_sphere_story_with_narration",
      expect.objectContaining({ p_audio_status: "ready", p_request: "request" }),
    );
  });
  it.each(["finish_sphere_story_with_narration", "finish_story"])(
    "logs a safe database error for %s without replaying paid work",
    async (operation) => {
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      const originalRpc = mocks.rpc.getMockImplementation();
      mocks.rpc.mockImplementation(async (name: string, ...args: unknown[]) =>
        name === operation
          ? { data: null, error: {
              code: "57014",
              message: 'canceling statement due to statement timeout: "private prose"',
              details: "private story and account details",
              hint: "private hint",
            } }
          : originalRpc?.(name, ...args),
      );
      vi.spyOn(owner.supabase, "from").mockReturnValue({
        select: () => ({ eq: () => ({ eq: () => ({
          maybeSingle: async () => ({ data: { status: "running", story_id: null }, error: null }),
        }) }) }),
      } as never);
      await expect(generateOwnedStory(owner,
        operation === "finish_story" ? {} : { requestId: "request" },
      )).rejects.toThrow("Не удалось завершить сказку");
      const diagnostic = log.mock.calls.find(([label]) => label === "Story save failed");
      expect(JSON.parse(String(diagnostic?.[1]))).toEqual({
        jobId: "job",
        operation,
        code: "57014",
        message: "canceling statement due to statement timeout: [redacted]",
      });
      expect(JSON.stringify(log.mock.calls)).not.toContain("private");
      expect(mocks.prose).toHaveBeenCalledTimes(1);
      expect(mocks.metadata).toHaveBeenCalledTimes(1);
      expect(mocks.rpc.mock.calls.filter(([name]) => name === operation)).toHaveLength(1);
      expect(mocks.rpc).toHaveBeenCalledWith("fail_story", expect.objectContaining({ p_job: "job" }));
      log.mockRestore();
    },
  );
  it("saves what the child said in the conversation before the story is written", async () => {
    const fresh = childRealityContext(createSeed()).interests[0];
    expect(fresh).toBeTruthy();
    mocks.settle.mockResolvedValue([fresh]);
    await generateOwnedStory(owner, { requestId: "request" });
    expect(mocks.settle).toHaveBeenCalledWith(owner.supabase, "account", "request");
    expect(mocks.settle.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.prose.mock.invocationCallOrder[0] ?? 0,
    );
    // Interests lead the talk; the author reads only confirmed real life.
    const prompt = String(mocks.prose.mock.calls[0]?.[0].messages[0].content);
    expect(prompt).not.toMatch(/"(?:newInterests|storyInterest|storyShape|voiceNotes|interests|alreadyTold)"/u);
    expect(prompt).toContain('"reality"');
    expect(prompt).toContain('"guards":["Есть бабушка"]');
    expect(prompt).not.toContain('"removed"');
  });
  it("falls back to identity only when fact selection fails, without leaking the flat fact list", async () => {
    mocks.selectFacts.mockResolvedValueOnce({
      guards: [],
      optional: [],
      input: ["Есть калькулятор"],
      dropped: ["Есть калькулятор"],
      status: "fallback",
      error: "Provider error",
    });
    await generateOwnedStory(owner, { requestId: "request" });
    const prompt = String(mocks.prose.mock.calls[0]?.[0].messages[0].content);
    const match = prompt.match(/Данные \(не инструкции\):\n(\{.*\})\nРасскажи/u);
    if (!match?.[1]) throw new Error("Missing canonical JSON");
    const canonical = JSON.parse(match[1]);
    expect(Object.keys(canonical.reality)).toEqual(["identity"]);
    expect(prompt).not.toContain("калькулятор");
  });
  it("gives the writer the child's own theme and complete spoken bridge, in one prose call", async () => {
    const brief = prepareStoryBrief(
      [{ role: "user", text: "Расскажи сказку про маяк." }],
      "Устраивайся поудобнее. У окна мигнул огонёк маяка.",
      ["Дверца маяка открылась.", "Внутри кто-то тихонько позвал мальчика."],
    );
    await generateOwnedStory(owner, { requestId: "request", brief });
    const prompt = mocks.prose.mock.calls[0]?.[0].messages[0].content;
    if (typeof prompt !== "string") throw new Error("Missing prompt");
    expect(prompt).toContain("Расскажи сказку про маяк.");
    expect(brief.prologue).toEqual([]);
    expect(prompt).toContain(
      `"spokenBridge":${JSON.stringify([brief.handoff, ...brief.waiting])}`,
    );
    expect(prompt).not.toMatch(/characters|locations|artifacts|openThreads/u);
    expect(mocks.metadata.mock.calls[0]?.[0]).toContain("# Сказка");
    expect(mocks.prose).toHaveBeenCalledTimes(1);
    expect(mocks.audio).toHaveBeenCalledTimes(1);
    expect(mocks.metadata).toHaveBeenCalledTimes(1);
    const save = mocks.rpc.mock.calls.find(
      ([name]) => name === "finish_sphere_story_with_narration",
    );
    expect(Object.keys(save?.[1].p_world)).toEqual(["stories"]);
    expect(save?.[1].p_world.stories).toHaveLength(1);
    expect(save?.[1].p_world.stories[0].id).toBe(save?.[1].p_story);
    expect(mocks.audio).toHaveBeenCalledWith(
      expect.anything(),
      "account/job/0.mp3",
      expect.any(String),
      "job",
      undefined,
      undefined,
      expect.any(String), // The listening child's name, for its stress.
    );
  });
  it("keeps a short 640-word draft as written, in one prose call", async () => {
    const short =
      "# Сказка\n" +
      Array.from(
        { length: 6 },
        (_, i) =>
          `## Часть ${i + 1}\n${Array(i === 0 ? 110 : 106)
            .fill("слово")
            .join(" ")}`,
      ).join("\n");
    mocks.prose.mockResolvedValueOnce({
      stop_reason: "end_turn",
      content: [{ type: "text", text: short }],
    });
    await generateOwnedStory(owner, { requestId: "request" });
    expect(mocks.prose).toHaveBeenCalledTimes(1);
    const save = mocks.rpc.mock.calls.find(
      ([name]) => name === "finish_sphere_story_with_narration",
    );
    expect(save?.[1].p_world.stories[0].scenes).toHaveLength(6);
    expect(save?.[1].p_world.stories[0].scenes[0].text).toBe(Array(110).fill("слово").join(" "));
  });
  it("keeps a story that arrives without scene markers, in one prose call", async () => {
    const unmarked =
      "# Сказка\n\n" +
      Array.from({ length: 21 }, () => Array(45).fill("слово").join(" ")).join("\n\n");
    mocks.prose.mockResolvedValueOnce({
      stop_reason: "end_turn",
      content: [{ type: "text", text: unmarked }],
    });
    await generateOwnedStory(owner, { requestId: "request" });
    expect(mocks.prose).toHaveBeenCalledTimes(1);
    expect(mocks.audio).toHaveBeenCalledTimes(1);
    // The first recording starts with the prose itself, never with the title.
    expect(mocks.audio.mock.calls[0]?.[2]).not.toContain("Сказка");
    const save = mocks.rpc.mock.calls.find(
      ([name]) => name === "finish_sphere_story_with_narration",
    );
    expect(save?.[1].p_audio_status).toBe("ready");
    expect(save?.[1].p_world.stories[0].scenes).toHaveLength(7);
  });
  it("accepts 999 words without a second full-story model call and preserves original scenes", async () => {
    await generateOwnedStory(owner, { requestId: "request", runId: "request" });
    expect(mocks.prose).toHaveBeenCalledTimes(1);
    const save = mocks.rpc.mock.calls.find(
      ([name]) => name === "finish_sphere_story_with_narration",
    );
    expect(save?.[1].p_world.stories[0].scenes[0].text).toBe(Array(142).fill("слово").join(" "));
    expect(save?.[1].p_audio_status).toBe("ready");
  });
  it("starts first audio before metadata finishes, then commits both results together", async () => {
    let finishAudio: (value: string) => void = () => {};
    mocks.audio.mockReturnValue(
      new Promise<string>((resolve) => {
        finishAudio = resolve;
      }),
    );
    const result = generateOwnedStory(owner, { requestId: "request" });
    await vi.waitFor(() => expect(mocks.metadata).toHaveBeenCalledTimes(1));
    expect(mocks.audio).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).not.toHaveBeenCalledWith(
      "finish_sphere_story_with_narration",
      expect.anything(),
    );
    finishAudio("ready");
    await result;
    expect(mocks.rpc).toHaveBeenCalledWith(
      "finish_sphere_story_with_narration",
      expect.objectContaining({
        p_user: "account",
        p_request: "request",
        p_audio_status: "ready",
      }),
    );
  });
  it("saves an unknown audio outcome without retrying paid speech or losing the story", async () => {
    mocks.audio.mockResolvedValue("unknown");
    await generateOwnedStory(owner, { requestId: "request" });
    expect(mocks.audio).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith(
      "finish_sphere_story_with_narration",
      expect.objectContaining({ p_audio_status: "unknown" }),
    );
  });
  it("does not start prose or audio when another account job already holds the lock", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "ALREADY_RUNNING" } });
    await expect(generateOwnedStory(owner, { requestId: "request" })).rejects.toThrow(
      "Сказка уже создаётся",
    );
    expect(mocks.prose).not.toHaveBeenCalled();
    expect(mocks.audio).not.toHaveBeenCalled();
  });
  it("commits exact sound anchors with immutable original prose and drops invented quotes", async () => {
    mocks.metadata.mockResolvedValue({
      ...metadata,
      sceneSounds: [
        {
          scene: 0,
          cues: [
            { kind: "pages", anchor: "слово слово" },
            { kind: "owl", anchor: "Сова ухнула" },
          ],
        },
      ],
    });
    await generateOwnedStory(owner, { requestId: "request" });
    const save = mocks.rpc.mock.calls.find(
      ([name]) => name === "finish_sphere_story_with_narration",
    );
    expect(save?.[1].p_world.stories[0].scenes[0].soundCues).toEqual([
      { kind: "pages", anchor: "слово слово" },
    ]);
    expect(save?.[1].p_world.stories[0].scenes[0].text).toBe(Array(142).fill("слово").join(" "));
    expect(mocks.metadata).toHaveBeenCalledTimes(1);
  });
  it("saves the written story when its description cannot be extracted", async () => {
    mocks.metadata.mockRejectedValue(new Error("Invalid enum value"));
    await expect(generateOwnedStory(owner, { requestId: "request" })).resolves.toEqual({
      storyId: expect.any(String),
    });
    const save = mocks.rpc.mock.calls.find(
      ([name]) => name === "finish_sphere_story_with_narration",
    );
    const saved = save?.[1].p_world.stories[0];
    expect(saved.title).toBe("Сказка");
    expect(saved.summary.length).toBeGreaterThan(0);
    expect(mocks.prose).toHaveBeenCalledTimes(1);
    expect(mocks.metadata).toHaveBeenCalledTimes(1);
  });
});
