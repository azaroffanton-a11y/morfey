import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { NARRATION_UPLOAD_RETRY_MS, prepareNarrationAudio } from "./story-narration.server";
import { narrationMedia } from "./media.server";

const { speech, upload } = vi.hoisted(() => ({
  speech: vi.fn(),
  upload: vi.fn(),
}));
vi.mock("./yandex-speech.server", () => ({
  synthesizeSphereSpeechTimed: speech,
  SpeechKitError: class extends Error {},
}));
const cloud = {
  storage: { from: () => ({ upload, list: vi.fn(async () => ({ data: [] })) }) },
} as unknown as SupabaseClient<Database>;
const client = narrationMedia(cloud, "owner");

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

describe("storing a finished recording", () => {
  afterEach(() => vi.useRealTimers());
  it("repeats a failed upload of the same recording without a second synthesis", async () => {
    vi.useFakeTimers();
    const journal = vi.spyOn(console, "info").mockImplementation(() => {});
    upload.mockResolvedValueOnce({ error: { name: "StorageUnknownError" } });
    const result = prepareNarrationAudio(client, "owner/story/0.mp3", "Начало.", "run");
    await vi.advanceTimersByTimeAsync(NARRATION_UPLOAD_RETRY_MS[0] ?? 0);
    expect(await result).toBe("ready");
    // The rescued attempt is still in the journal, with no path or prose.
    const lines = journal.mock.calls.map((call) => JSON.parse(String(call[1])));
    expect(lines).toEqual([
      expect.objectContaining({ step: "upload_failed", scene: 0, attempt: 1, name: "StorageUnknownError" }),
      expect.objectContaining({ step: "narration", scene: 0, outcome: "ready", failedUploads: 1, characters: 7 }),
    ]);
    expect(JSON.stringify(journal.mock.calls)).not.toMatch(/owner|Начало/u);
    journal.mockRestore();
    expect(upload).toHaveBeenCalledTimes(2);
    expect(upload.mock.calls[1]?.[1]).toBe(upload.mock.calls[0]?.[1]);
    expect(speech).toHaveBeenCalledTimes(1);
  });
  it("gives up after three upload attempts, logs without private text and never resynthesizes", async () => {
    vi.useFakeTimers();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const lost = Object.assign(new TypeError("fetch failed for owner/story/2.mp3"), {
      cause: { name: "Error", code: "ECONNRESET" },
    });
    upload
      .mockResolvedValueOnce({ error: { name: "StorageUnknownError", originalError: lost } })
      .mockResolvedValueOnce({ error: { name: "StorageApiError", status: 413, code: "EntityTooLarge" } })
      .mockRejectedValueOnce(new DOMException("timed out", "TimeoutError"));
    const result = prepareNarrationAudio(client, "owner/story/2.mp3", "PRIVATE TEXT", "run", {
      scene: 2,
      sceneCount: 5,
    });
    await vi.advanceTimersByTimeAsync(NARRATION_UPLOAD_RETRY_MS.reduce((sum, ms) => sum + ms, 0));
    expect(await result).toBe("unknown");
    expect(upload).toHaveBeenCalledTimes(3);
    expect(log).toHaveBeenCalledWith("Sphere narration failure", {
      stage: "upload",
      scene: 2,
      uploadStatus: "TimeoutError",
      bytes: 5,
      attempts: [
        { ms: 0, name: "StorageUnknownError", cause: "TypeError>ECONNRESET" },
        { ms: 0, name: "StorageApiError", status: 413, code: "EntityTooLarge" },
        { ms: 0, name: "TimeoutError" },
      ],
    });
    expect(JSON.stringify(log.mock.calls)).not.toContain("owner/story");
    expect(JSON.stringify(log.mock.calls)).not.toContain("PRIVATE TEXT");
    expect(speech).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});
