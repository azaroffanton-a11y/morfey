import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { createDemoWorld as createSeed } from "@/test/demo-world";
import { narrationSegment, runSphereStory, waitingSpeech } from "./sphere-story.server";
import { encodeStoryRequest } from "./story-brief";
import { confirmedBrief as prepareStoryBrief } from "@/test/story-intent-fixture";

const mocks = vi.hoisted(() => ({
  read: vi.fn(),
  claim: vi.fn(),
  speech: vi.fn(),
  signed: vi.fn(),
  story: vi.fn(),
  download: vi.fn(),
  update: vi.fn(),
  waiting: vi.fn(),
}));
vi.mock("./yandex-speech.server", () => ({ synthesizeSphereSpeech: mocks.waiting, speechBase64: vi.fn() }));
vi.mock("./story-generation.server", () => ({ generateOwnedStory: mocks.story }));
vi.mock("./story-narration.server", () => ({ prepareNarrationAudio: mocks.speech }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({ insert: mocks.claim, update: mocks.update }),
  },
}));
const chain = { select: () => chain, eq: () => chain, maybeSingle: mocks.read };
const world = createSeed();
const owner = {
  userId: "caller",
  supabase: {
    rpc: vi.fn(async () => ({ data: world, error: null })),
    from: () => chain,
    storage: { from: () => ({ createSignedUrl: mocks.signed, download: mocks.download }) },
  } as unknown as SupabaseClient<Database>,
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.download.mockResolvedValue({ data: null, error: null });
  const updated = {
    eq: vi.fn(() => updated),
    then: (resolve: (value: { error: null }) => void) => resolve({ error: null }),
  };
  mocks.update.mockReturnValue(updated);
  mocks.signed.mockResolvedValue({
    data: { signedUrl: "https://test.invalid/private.mp3" },
    error: null,
  });
});
describe("shared durable narration preparation", () => {
  it("returns no backup audio for a handoff-only request even while the tale is delayed", async () => {
    const brief = prepareStoryBrief(
      [{ role: "user", text: "Расскажи сказку про маяк." }],
      "Устраивайся поудобнее. Мы отправляемся к тихой тайне маяка.",
    );
    mocks.read.mockResolvedValue({
      data: { status: "running", confirmed_text: encodeStoryRequest(brief) },
      error: null,
    });
    expect(await waitingSpeech(owner, "call-id", 0)).toEqual({ audio: null });
    expect(await waitingSpeech(owner, "call-id", 1)).toEqual({ audio: null });
    expect(mocks.waiting).not.toHaveBeenCalled();
  });
  it("passes the real scene index and count for remaining-scene speech", async () => {
    const story = world.stories[0];
    if (!story) throw new Error("missing test story");
    const scene = story.scenes.length - 1;
    mocks.read.mockResolvedValue({ data: null, error: null });
    mocks.claim.mockResolvedValue({ error: null });
    mocks.speech.mockResolvedValue("ready");
    await narrationSegment(owner, story.id, scene);
    expect(mocks.speech).toHaveBeenCalledWith(
      expect.anything(),
      `caller/${story.id}/${scene}.mp3`,
      expect.any(String),
      expect.any(String),
      { scene, sceneCount: story.scenes.length },
      [], // No counted action in this scene: no extra pause is requested.
      expect.any(String), // The listening child's name, for its stress.
    );
  });
  it("reads the server-owned opening from the saved request rather than accepting a client brief", async () => {
    const brief = prepareStoryBrief([{ role: "user", text: "Расскажи сказку про маяк." }], "");
    mocks.read.mockResolvedValue({
      data: { status: "pending", story_id: null, confirmed_text: encodeStoryRequest(brief) },
      error: null,
    });
    mocks.story.mockResolvedValue({ storyId: "new-story" });
    expect(await runSphereStory(owner, "call-id")).toEqual({ storyId: "new-story" });
    expect(mocks.story).toHaveBeenCalledWith(owner, {
      requestId: "call-id",
      runId: "call-id",
      brief,
    });
  });
  it("a duplicate saved request returns the same story without another paid generation", async () => {
    mocks.read.mockResolvedValue({
      data: { status: "saved", story_id: "existing-story", confirmed_text: "Да." },
      error: null,
    });
    expect(await runSphereStory(owner, "call-id")).toEqual({ storyId: "existing-story" });
    expect(mocks.story).not.toHaveBeenCalled();
  });
  it("does not replay a running request after interruption", async () => {
    mocks.read.mockResolvedValue({
      data: { status: "running", story_id: null, confirmed_text: "Да." },
      error: null,
    });
    expect(await runSphereStory(owner, "call-id")).toEqual({ running: true });
    expect(mocks.story).not.toHaveBeenCalled();
  });
  it("reads back a scene already claimed by another tab without another paid request", async () => {
    const story = world.stories[0];
    if (!story) throw new Error("missing test story");
    mocks.read
      .mockResolvedValueOnce({ data: { status: "generating" }, error: null })
      .mockResolvedValueOnce({
        data: { status: "ready", path: "caller/story/0.mp3" },
        error: null,
      });
    expect(await narrationSegment(owner, story.id, 0)).toEqual({
      url: "https://test.invalid/private.mp3",
    });
    expect(mocks.claim).not.toHaveBeenCalled();
    expect(mocks.speech).not.toHaveBeenCalled();
  });
  it("handles a competing unique claim by reading its result instead of regenerating speech", async () => {
    const story = world.stories[0];
    if (!story) throw new Error("missing test story");
    mocks.read.mockResolvedValueOnce({ data: null, error: null }).mockResolvedValueOnce({
      data: { status: "ready", path: "caller/story/0.mp3" },
      error: null,
    });
    mocks.claim.mockResolvedValue({ error: { code: "23505" } });
    await narrationSegment(owner, story.id, 0);
    expect(mocks.claim).toHaveBeenCalledTimes(1);
    expect(mocks.speech).not.toHaveBeenCalled();
  });
  it("never retries an unknown paid scene", async () => {
    const story = world.stories[0];
    if (!story) throw new Error("missing test story");
    mocks.read.mockResolvedValue({ data: { status: "unknown" }, error: null });
    await expect(narrationSegment(owner, story.id, 0)).rejects.toThrow("повторная платная попытка");
    expect(mocks.speech).not.toHaveBeenCalled();
  });
  it("recovers an uploaded file after an interrupted generating status write without resynthesis", async () => {
    const story = world.stories[0];
    if (!story) throw new Error("missing test story");
    mocks.read.mockResolvedValue({
      data: {
        status: "generating",
        path: null,
        created_at: new Date(Date.now() - 60_000).toISOString(),
      },
      error: null,
    });
    mocks.download.mockResolvedValue({ data: { size: 512 }, error: null });
    expect(await narrationSegment(owner, story.id, 0)).toEqual({
      url: "https://test.invalid/private.mp3",
    });
    expect(mocks.download).toHaveBeenCalledWith(`caller/${story.id}/0.mp3`);
    expect(mocks.update).toHaveBeenCalledWith({
      status: "ready",
      path: `caller/${story.id}/0.mp3`,
    });
    expect(mocks.speech).not.toHaveBeenCalled();
    expect(mocks.claim).not.toHaveBeenCalled();
  });
  it("never changes a settled unknown recording even when a file may exist", async () => {
    const story = world.stories[0];
    if (!story) throw new Error("missing test story");
    mocks.read.mockResolvedValue({
      data: { status: "unknown", created_at: "2026-01-01T00:00:00Z" },
      error: null,
    });
    await expect(narrationSegment(owner, story.id, 0)).rejects.toThrow("повторная платная попытка");
    expect(mocks.download).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.speech).not.toHaveBeenCalled();
  });
  it("refuses stories outside the authenticated world before signing or creating speech", async () => {
    await expect(narrationSegment(owner, "another-owner-story", 0)).rejects.toThrow(
      "Сказка не найдена",
    );
    expect(mocks.signed).not.toHaveBeenCalled();
    expect(mocks.speech).not.toHaveBeenCalled();
  });
});
