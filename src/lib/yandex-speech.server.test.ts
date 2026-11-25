import { afterEach, describe, expect, it, vi } from "vitest";
import { speechKitRequest, SpeechKitError, synthesizeSphereSpeech } from "./yandex-speech.server";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
function configure() {
  vi.stubEnv("YANDEX_API_KEY", "test-only-credential");
  vi.stubEnv("YANDEX_FOLDER_ID", "test-only-folder");
}
describe("one Russian Yandex signature voice", () => {
  it("uses filipp for both modes and matching -16 LUFS loudness", () => {
    const dialog = speechKitRequest("Привет!", false);
    const story = speechKitRequest("Конец.", true);
    expect(dialog.hints).toEqual([{ voice: "filipp" }, { speed: 1 }, { volume: -16 }]);
    expect(story.hints).toEqual([{ voice: "filipp" }, { speed: 0.94 }, { volume: -16 }]);
    expect(story.outputAudioSpec.containerAudio.containerAudioType).toBe("MP3");
    expect(story.loudnessNormalizationType).toBe("LUFS");
    expect(story.unsafeMode).toBe(true);
  });
  it("enables documented segmentation for a scene longer than the 250-character default", () => {
    const text = "Длинная сказочная сцена. ".repeat(30);
    expect(text.length).toBeGreaterThan(250);
    expect(speechKitRequest(text, true)).toMatchObject({ text, unsafeMode: true });
  });
  it("joins v3 audio chunks once without repeating a synthesis request", async () => {
    configure();
    const fetcher = vi.fn(
      async () =>
        new Response(
          '{"result":{"audioChunk":{"data":"YWJj"}}}\n{"result":{"audioChunk":{"data":"ZGVm"}}}',
        ),
    );
    vi.stubGlobal("fetch", fetcher);
    const audio = await synthesizeSphereSpeech("Привет!");
    const text = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsText(audio);
    });
    expect(text).toBe("abcdef");
    expect(audio.type).toBe("audio/mpeg");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("does not replay an unknown paid outcome or reflect provider error text", async () => {
    configure();
    const fetcher = vi.fn(
      async () => new Response("untrusted reflected private input", { status: 503 }),
    );
    vi.stubGlobal("fetch", fetcher);
    const failure = await synthesizeSphereSpeech("Сказка.").catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(SpeechKitError);
    expect(failure).toHaveProperty("outcome", "unknown");
    expect(String(failure)).not.toContain("untrusted reflected private input");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("rejects missing configuration before a billable request", async () => {
    vi.stubEnv("YANDEX_API_KEY", "");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    await expect(synthesizeSphereSpeech("Привет!")).rejects.toHaveProperty(
      "outcome",
      "not_started",
    );
    expect(fetcher).not.toHaveBeenCalled();
  });
});
