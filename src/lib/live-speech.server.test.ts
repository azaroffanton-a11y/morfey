import { afterEach, describe, expect, it, vi } from "vitest";
import { createLiveSpeechQueue } from "./live-speech.server";
const { synthesize } = vi.hoisted(() => ({ synthesize: vi.fn(async (_text: string, _options: { signal: AbortSignal }) => new Blob(["audio"])) }));
vi.mock("./yandex-speech.server", () => ({ synthesizeSphereSpeech: synthesize, speechBase64: async () => "YXVkaW8=" }));
afterEach(() => { vi.clearAllMocks(); vi.useRealTimers(); });
describe("trusted relay speech queue", () => {
  it("speaks the complete handoff once and marks its actual playback payload", async () => {
    const events: object[] = []; const work: Promise<unknown>[] = [];
    const queue = createLiveSpeechQueue((e) => events.push(e), (p) => work.push(p));
    queue.handoff("Тихая сказка начинается. Устраивайся, если хочется.");
    await Promise.all(work);
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(synthesize.mock.calls[0]?.[0]).toBe("Тихая сказка начинается. Устраивайся, если хочется.");
    expect(events.at(-1)).toMatchObject({ type: "app.speech.chunk", final: true, handoff: true });
    queue.close();
  });
  it("discards pending words on interruption without cancelling a story or replaying speech", async () => {
    vi.useFakeTimers();
    const events: object[] = []; const work: Promise<unknown>[] = [];
    const queue = createLiveSpeechQueue((e) => events.push(e), (p) => work.push(p));
    queue.append("Старая незаконченная фраза");
    queue.interrupt();
    await vi.advanceTimersByTimeAsync(1000);
    expect(synthesize).not.toHaveBeenCalled();
    queue.append("Новый ответ."); await Promise.all(work);
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(events.at(-1)).toMatchObject({ revision: 1, final: true });
    queue.close();
  });
});