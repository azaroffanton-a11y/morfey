import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { prepareNarrationAudio } from "./story-narration.server";
import { SPHERE_VOICE } from "./sphere-story";

const { speech, upload } = vi.hoisted(() => ({
  speech: vi.fn(),
  upload: vi.fn(),
}));
vi.mock("@lovable.dev/ai-gateway", () => ({
  generateSpeech: speech,
  GatewayError: class extends Error {},
}));
const admin = {
  storage: { from: () => ({ upload, list: vi.fn(async () => ({ data: [] })) }) },
} as unknown as SupabaseClient<Database>;

beforeEach(() => {
  vi.clearAllMocks();
  speech.mockResolvedValue(new Response(new Blob(["audio"])));
  upload.mockResolvedValue({ error: null });
});

describe("signature narration", () => {
  it("uses the same ash identity as conversation and the agreed calm speed", async () => {
    expect(SPHERE_VOICE).toBe("ash");
    expect(
      await prepareNarrationAudio(admin, "owner/story/0.mp3", "Он повернул ключ.", "run"),
    ).toBe("ready");
    expect(speech).toHaveBeenCalledWith(
      expect.objectContaining({
        voice: "ash",
        speed: 0.92,
        input: "Он повернул ключ.",
        model: "openai/gpt-4o-mini-tts",
      }),
      { runId: "run", metadata: { narration_path: "owner/story/0.mp3" } },
    );
    expect(upload).toHaveBeenCalledTimes(1);
  });
  it("never automatically regenerates an uncertain paid voice request", async () => {
    speech.mockRejectedValue(new Error("lost response"));
    expect(await prepareNarrationAudio(admin, "owner/story/0.mp3", "Конец.", "run")).toBe(
      "unknown",
    );
    expect(speech).toHaveBeenCalledTimes(1);
  });
});
