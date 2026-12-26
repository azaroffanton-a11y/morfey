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
  it("uses the same masculine signature voice and natural slower delivery in both modes", () => {
    const dialog = speechKitRequest("Привет!", false);
    const story = speechKitRequest("Конец.", true);
    expect(dialog.hints).toEqual([{ voice: "alexander" }, { role: "good" }, { speed: 0.88 }]);
    expect(story.hints).toEqual([{ voice: "alexander" }, { role: "good" }, { speed: 0.88 }]);
    expect(story.outputAudioSpec.containerAudio.containerAudioType).toBe("MP3");
    expect(story.loudnessNormalizationType).toBe("LUFS");
    expect(story.unsafeMode).toBe(true);
  });
  it("sends the settling speed with Alexander's same role without a selectable voice", () => {
    const story = speechKitRequest("Море стихло.", true, { scene: 6, sceneCount: 7 });
    expect(story.hints).toEqual([{ voice: "alexander" }, { role: "good" }, { speed: 0.85 }]);
  });
  it("enables documented segmentation for a scene longer than the 250-character default", () => {
    const text = "Длинная сказочная сцена. ".repeat(30);
    expect(text.length).toBeGreaterThan(250);
    expect(speechKitRequest(text, true)).toMatchObject({ unsafeMode: true });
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

it("distinguishes an OK response with malformed audio from a successful recording", async () => {
 configure();
 const log=vi.spyOn(console,"error").mockImplementation(() => {});
 const fetcher=vi.fn(async()=>new Response("INVALID_PRIVATE_RESPONSE"));
 vi.stubGlobal("fetch",fetcher);
 await expect(synthesizeSphereSpeech("Сказка.")).rejects.toHaveProperty("outcome","unknown");
 expect(log).toHaveBeenCalledWith("SpeechKit response failure",{stage:"response_frame",status:200});
 expect(JSON.stringify(log.mock.calls)).not.toContain("INVALID_PRIVATE_RESPONSE");
 expect(fetcher).toHaveBeenCalledTimes(1);
 log.mockRestore();
});
