import { afterEach, describe, expect, it, vi } from "vitest";
import { createLiveSpeechQueue } from "./live-speech.server";
const { synthesize } = vi.hoisted(() => ({
  synthesize: vi.fn(
    async (_text: string, _options: { signal: AbortSignal; narration?: boolean }) =>
      new Blob(["audio"]),
  ),
}));
vi.mock("./yandex-speech.server", () => ({
  synthesizeSphereSpeech: synthesize,
  speechBase64: async () => "YXVkaW8=",
}));
afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});
describe("trusted relay speech queue", () => {
  it("speaks the complete handoff once and marks its actual playback payload", async () => {
    const events: object[] = [];
    const work: Promise<unknown>[] = [];
    const queue = createLiveSpeechQueue(
      (e) => events.push(e),
      (p) => work.push(p),
    );
    queue.handoff("Тихая сказка начинается. Устраивайся, если хочется.");
    await Promise.all(work);
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(synthesize.mock.calls[0]?.[0]).toBe(
      "Тихая сказка начинается. Устраивайся, если хочется.",
    );
    expect(synthesize.mock.calls[0]?.[1]).toMatchObject({ narration: true });
    expect(events.at(-1)).toMatchObject({ type: "app.speech.chunk", final: true, handoff: true });
    queue.close();
  });
  it("filters humming across provider fragments without charging for empty speech", async () => {
    vi.useFakeTimers();
    const queue = createLiveSpeechQueue(
      () => {},
      () => {},
    );
    queue.append("М-");
    queue.append("м-м… Привет.");
    await vi.advanceTimersByTimeAsync(220);
    expect(synthesize.mock.calls[0]?.[0]).toBe("Привет.");
    queue.close();
  });
  it("skips an invalid bridge without generating canned speech", async () => {
    const events: object[] = [];
    const queue = createLiveSpeechQueue(
      (event) => events.push(event),
      () => {},
    );
    queue.handoff("");
    expect(synthesize).not.toHaveBeenCalled();
    expect(events.at(-1)).toEqual({ type: "app.speech.handoff.skipped" });
    queue.close();
  });
  it("does not synthesize an unfinished phrase even after a five-second model pause", async () => {
    vi.useFakeTimers();
    const queue = createLiveSpeechQueue(
      () => {},
      () => {},
    );
    queue.append("Потому что на самом деле");
    await vi.advanceTimersByTimeAsync(5000);
    expect(synthesize).not.toHaveBeenCalled();
    queue.append(" маяк светил для кораблей.");
    await vi.advanceTimersByTimeAsync(220);
    expect(synthesize).toHaveBeenCalledWith(
      "Потому что на самом деле маяк светил для кораблей.",
      expect.anything(),
    );
    queue.close();
  });
  it("joins sentences that arrive together into one natural synthesis request", async () => {
    vi.useFakeTimers();
    const queue = createLiveSpeechQueue(
      () => {},
      () => {},
    );
    queue.append("Здравствуй, Антоша! Как прошёл ");
    queue.append("твой вечер?");
    await vi.advanceTimersByTimeAsync(220);
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(synthesize.mock.calls[0]?.[0]).toBe("Здравствуй, Антоша! Как прошёл твой вечер?");
    queue.close();
  });
  it("keeps decimal notation inside a complete phrase", async () => {
    vi.useFakeTimers();
    const queue = createLiveSpeechQueue(
      () => {},
      () => {},
    );
    queue.append("Там было 2.5 метра.");
    await vi.advanceTimersByTimeAsync(220);
    expect(synthesize.mock.calls[0]?.[0]).toBe("Там было 2.5 метра.");
    expect(synthesize).toHaveBeenCalledTimes(1);
    queue.close();
  });
  it("waits for the rest of a name after an initial", async () => {
    vi.useFakeTimers();
    const queue = createLiveSpeechQueue(
      () => {},
      () => {},
    );
    queue.append("Пришёл А.");
    await vi.advanceTimersByTimeAsync(5000);
    expect(synthesize).not.toHaveBeenCalled();
    queue.append(" Петров.");
    await vi.advanceTimersByTimeAsync(220);
    expect(synthesize.mock.calls[0]?.[0]).toBe("Пришёл А. Петров.");
    queue.close();
  });
  it("never finishes a phrase that stalls after a conjunction", async () => {
    vi.useFakeTimers();
    const queue = createLiveSpeechQueue(
      () => {},
      () => {},
    );
    queue.append("Я думаю, что");
    await vi.advanceTimersByTimeAsync(5000);
    expect(synthesize).not.toHaveBeenCalled();
    queue.close();
  });
  it("prepares at most two phrases concurrently and delivers them in spoken order", async () => {
    vi.useFakeTimers();
    const release: (() => void)[] = [];
    synthesize.mockImplementation(
      (text: string) => new Promise((resolve) => release.push(() => resolve(new Blob([text])))),
    );
    const events: { type: string; sequence?: number }[] = [];
    const queue = createLiveSpeechQueue(
      (e) => events.push(e as { type: string }),
      () => {},
    );
    queue.append("Один.");
    await vi.advanceTimersByTimeAsync(220);
    queue.append(" Два.");
    await vi.advanceTimersByTimeAsync(220);
    queue.append(" Три.");
    await vi.advanceTimersByTimeAsync(220);
    expect(synthesize).toHaveBeenCalledTimes(2);
    release[1]?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(events.filter((e) => e.type === "app.speech.chunk")).toHaveLength(0);
    release[0]?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(events.filter((e) => e.type === "app.speech.chunk").map((e) => e.sequence)).toEqual([
      1, 2,
    ]);
    expect(synthesize).toHaveBeenCalledTimes(3);
    release[2]?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(events.filter((e) => e.type === "app.speech.chunk").map((e) => e.sequence)).toEqual([
      1, 2, 3,
    ]);
    queue.close();
  });
  it("does not replay a failed synthesis or leave queued speech running", async () => {
    vi.useFakeTimers();
    synthesize.mockRejectedValueOnce(new Error("Unknown speech outcome"));
    const events: object[] = [];
    const queue = createLiveSpeechQueue(
      (event) => events.push(event),
      () => {},
    );
    queue.append("Законченный ответ.");
    await vi.advanceTimersByTimeAsync(5000);
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(events).toContainEqual({
      type: "app.error",
      error: { message: "Unknown speech outcome" },
    });
    expect(events).not.toContainEqual(expect.objectContaining({ type: "app.speech.chunk" }));
    queue.close();
  });
  it("discards pending words on interruption without cancelling a story or replaying speech", async () => {
    vi.useFakeTimers();
    synthesize.mockImplementation(async () => new Blob(["audio"]));
    const events: object[] = [];
    const work: Promise<unknown>[] = [];
    const queue = createLiveSpeechQueue(
      (e) => events.push(e),
      (p) => work.push(p),
    );
    queue.append("Старая незаконченная фраза");
    queue.interrupt();
    await vi.advanceTimersByTimeAsync(2000);
    expect(synthesize).not.toHaveBeenCalled();
    queue.append("Новый ответ.");
    await vi.advanceTimersByTimeAsync(220);
    await Promise.all(work);
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(events.at(-1)).toMatchObject({ revision: 1, final: true });
    queue.close();
  });
});
