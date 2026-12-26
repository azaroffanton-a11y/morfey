import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { prepareNarrationAudio } from "./story-narration.server";

const { speech, upload } = vi.hoisted(() => ({
  speech: vi.fn(),
  upload: vi.fn(),
}));
vi.mock("./yandex-speech.server", () => ({
  synthesizeSphereSpeechTimed: speech,
  SpeechKitError: class extends Error {},
}));
const client = {
  storage: { from: () => ({ upload, list: vi.fn(async () => ({ data: [] })) }) },
} as unknown as SupabaseClient<Database>;

beforeEach(() => {
  vi.clearAllMocks();
  speech.mockResolvedValue({ audio: new Blob(["audio"], { type: "audio/mpeg" }), words: [] });
  upload.mockResolvedValue({ error: null });
});

describe("signature narration", () => {
  it("passes the exact scene position so the last two parts settle using the same voice", async () => {
    await prepareNarrationAudio(client, "owner/story/6.mp3", "Море стихло.", "run", {
      scene: 6,
      sceneCount: 7,
    });
    expect(speech).toHaveBeenCalledWith("Море стихло.", {
      narration: true,
      position: { scene: 6, sceneCount: 7 },
    });
  });
  it("saves Yandex narration privately without an OpenAI speech request", async () => {
    expect(
      await prepareNarrationAudio(client, "owner/story/0.mp3", "Он повернул ключ.", "run"),
    ).toBe("ready");
    expect(speech).toHaveBeenCalledWith("Он повернул ключ.", { narration: true });
    expect(upload).toHaveBeenCalledWith("owner/story/0.mp3", expect.any(Blob), {
      contentType: "audio/mpeg",
      upsert: false,
    });
    expect(upload).toHaveBeenCalledTimes(1);
  });
  it("never automatically regenerates an uncertain paid voice request", async () => {
    speech.mockRejectedValue(new Error("lost response"));
    expect(await prepareNarrationAudio(client, "owner/story/0.mp3", "Конец.", "run")).toBe(
      "unknown",
    );
    expect(speech).toHaveBeenCalledTimes(1);
  });
});

it("logs upload-stage failure without private text and never resynthesizes", async () => {
 const log = vi.spyOn(console,"error").mockImplementation(() => {});
 upload.mockResolvedValue({error:{name:"StorageError"}});
 expect(await prepareNarrationAudio(client,"owner/story/2.mp3","PRIVATE TEXT","run",{scene:2,sceneCount:5})).toBe("unknown");
 expect(log).toHaveBeenCalledWith("Sphere narration failure",{stage:"upload",scene:2,uploadStatus:"StorageError"});
 expect(JSON.stringify(log.mock.calls)).not.toContain("PRIVATE TEXT");
 expect(speech).toHaveBeenCalledTimes(1);
 log.mockRestore();
});
