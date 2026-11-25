import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { createSeed } from "./seed";
import { narrationSegment } from "./sphere-story.server";

const mocks = vi.hoisted(() => ({
  read: vi.fn(),
  claim: vi.fn(),
  speech: vi.fn(),
  signed: vi.fn(),
}));
vi.mock("./story-narration.server", () => ({ prepareNarrationAudio: mocks.speech }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({ insert: mocks.claim }),
  },
}));
const chain = { select: () => chain, eq: () => chain, maybeSingle: mocks.read };
const world = createSeed();
const owner = {
  userId: "caller",
  supabase: {
    rpc: vi.fn(async () => ({ data: world, error: null })),
    from: () => chain,
    storage: { from: () => ({ createSignedUrl: mocks.signed }) },
  } as unknown as SupabaseClient<Database>,
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.signed.mockResolvedValue({
    data: { signedUrl: "https://test.invalid/private.mp3" },
    error: null,
  });
});
describe("shared durable narration preparation", () => {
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
  it("refuses stories outside the authenticated world before signing or creating speech", async () => {
    await expect(narrationSegment(owner, "another-owner-story", 0)).rejects.toThrow(
      "Сказка не найдена",
    );
    expect(mocks.signed).not.toHaveBeenCalled();
    expect(mocks.speech).not.toHaveBeenCalled();
  });
});
