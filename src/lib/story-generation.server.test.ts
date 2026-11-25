import { beforeEach, describe, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { createSeed } from "./seed";
import { freshUniverse } from "./storycraft";
import { generateOwnedStory } from "./story-generation.server";
import { prepareStoryBrief } from "./story-brief";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  prose: vi.fn(),
  metadata: vi.fn(),
  audio: vi.fn(),
  remove: vi.fn(),
}));
vi.mock("@lovable.dev/ai-gateway", () => ({
  generateMessage: mocks.prose,
  GatewayError: class extends Error {},
}));
vi.mock("./story-metadata.server", () => ({ extractStoryMetadata: mocks.metadata }));
vi.mock("./story-narration.server", () => ({ prepareNarrationAudio: mocks.audio }));
vi.mock("./parent-chat.server", () => ({ readParentMessages: async () => [] }));
vi.mock("./child-voice.server", () => ({ readVoiceNotes: async () => [] }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { rpc: mocks.rpc, storage: { from: () => ({ remove: mocks.remove }) } },
}));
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
  returningCharacterIds: [],
  newCharacters: [],
  location: { name: "Лес", description: "" },
  linkedLocationIds: [],
  usedArtifactIds: [],
  newArtifact: null,
  openThread: "",
};
beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(owner.supabase, "rpc").mockResolvedValue({
    data: freshUniverse(createSeed()),
    error: null,
    count: null,
    status: 200,
    statusText: "OK",
  });
  mocks.rpc.mockImplementation(async (name: string) => ({
    data: name === "claim_sphere_story" ? "job" : null,
    error: null,
  }));
  mocks.prose.mockResolvedValue({
    stop_reason: "end_turn",
    content: [{ type: "text", text: prose }],
  });
  mocks.metadata.mockResolvedValue(metadata);
  mocks.audio.mockResolvedValue("ready");
});
describe("fast story preparation", () => {
  it("passes the exact spoken lighthouse opening to prose and metadata in one paid prose call", async () => {
    const brief = prepareStoryBrief(
      [{ role: "user", text: "Расскажи сказку про маяк." }],
      "",
      [],
      "shared",
    );
    await generateOwnedStory(owner, { requestId: "request", brief });
    const prompt = mocks.prose.mock.calls[0]?.[0].messages[0].content;
    const canonical = mocks.metadata.mock.calls[0]?.[0];
    if (typeof canonical !== "string" || typeof prompt !== "string")
      throw new Error("Missing canonical input");
    expect(JSON.parse(canonical).currentStory).toEqual(brief);
    expect(prompt).toContain(JSON.stringify(brief));
    expect(mocks.prose).toHaveBeenCalledTimes(1);
    expect(mocks.audio).toHaveBeenCalledTimes(1);
    expect(mocks.metadata).toHaveBeenCalledTimes(1);
    expect(JSON.parse(canonical).audience.targetAge).toEqual({ min: 7, max: 10 });
    expect(mocks.audio).toHaveBeenCalledWith(
      expect.anything(),
      "account/job/0.mp3",
      expect.any(String),
      "job",
      { scene: 0, sceneCount: 7 },
    );
  });
  it("repairs a fully delivered 741-word draft once, instead of rejecting the real edge case", async () => {
    const short =
      "# Сказка\n" +
      Array.from(
        { length: 7 },
        (_, i) =>
          `## Часть ${i + 1}\n${Array(i === 0 ? 105 : 106)
            .fill("слово")
            .join(" ")}`,
      ).join("\n");
    mocks.prose.mockResolvedValueOnce({
      stop_reason: "end_turn",
      content: [{ type: "text", text: short }],
    });
    await generateOwnedStory(owner, { requestId: "request" });
    expect(mocks.prose).toHaveBeenCalledTimes(2);
    expect(mocks.audio).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith(
      "finish_sphere_story_with_narration",
      expect.objectContaining({ p_audio_status: "ready" }),
    );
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
});
