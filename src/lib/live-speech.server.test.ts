import { afterEach, describe, expect, it, vi } from "vitest";
import { createLiveSpeechQueue, handsOver } from "./live-speech.server";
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
  it("synthesizes a complete reply after 140ms, but never a fragment", async () => {
    vi.useFakeTimers();
    const queue = createLiveSpeechQueue(
      () => {},
      () => {},
    );
    queue.append("Это был очень большой и красивый мост через реку.");
    await vi.advanceTimersByTimeAsync(139);
    expect(synthesize).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(synthesize).toHaveBeenCalledTimes(1);
    queue.close();
  });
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
  it("voices the provider's words as written, without rewriting them", async () => {
    vi.useFakeTimers();
    const queue = createLiveSpeechQueue(
      () => {},
      () => {},
    );
    queue.append(" Ух ты, ");
    queue.append("какой длинный поезд!");
    await vi.advanceTimersByTimeAsync(1200);
    expect(synthesize.mock.calls[0]?.[0]).toBe("Ух ты, какой длинный поезд!");
    queue.close();
  });
  it("speaks the first full sentence at once and the rest of the reply together", async () => {
    vi.useFakeTimers();
    const events: { type?: string; handover?: boolean }[] = [];
    const queue = createLiveSpeechQueue(
      (e) => events.push(e),
      () => {},
    );
    queue.append("Большой поезд на станции слышно издалека, даже рельсы гудят.");
    expect(synthesize).not.toHaveBeenCalled();
    queue.append(" Он везёт");
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(synthesize.mock.calls[0]?.[0]).toBe(
      "Большой поезд на станции слышно издалека, даже рельсы гудят.",
    );
    queue.append(" вагоны. А что тебе в нём запомнилось больше всего?");
    await vi.advanceTimersByTimeAsync(380);
    expect(synthesize).toHaveBeenCalledTimes(2);
    expect(synthesize.mock.calls[1]?.[0]).toBe(
      "Он везёт вагоны. А что тебе в нём запомнилось больше всего?",
    );
    expect(events.filter((e) => e.type === "app.speech.pending").map((e) => e.handover)).toEqual([
      false,
      true,
    ]);
    queue.close();
  });
  it("speaks closing questions immediately, including a lone short question", async () => {
    vi.useFakeTimers();
    const queue = createLiveSpeechQueue(
      () => {},
      () => {},
    );
    queue.append("Привет, Антон! Чем ты сегодня занимался после школы?");
    expect(synthesize).toHaveBeenCalledTimes(1);
    queue.interrupt();
    queue.append("А почему?");
    expect(synthesize).toHaveBeenCalledTimes(2);
    expect(synthesize.mock.calls[1]?.[0]).toBe("А почему?");
    queue.close();
  });
  it("uses only 140ms coalescing for a short statement, with no 420ms hold", async () => {
    vi.useFakeTimers();
    const queue = createLiveSpeechQueue(
      () => {},
      () => {},
    );
    queue.append("Понял тебя.");
    await vi.advanceTimersByTimeAsync(139);
    expect(synthesize).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(synthesize.mock.calls[0]?.[0]).toBe("Понял тебя.");
    queue.append(" А какого цвета была твоя ракета?");
    expect(synthesize).toHaveBeenCalledTimes(2);
    expect(synthesize.mock.calls[1]?.[0]).toBe("А какого цвета была твоя ракета?");
    queue.close();
  });
  it("still speaks a lone short reply after 1200ms", async () => {
    vi.useFakeTimers();
    const queue = createLiveSpeechQueue(
      () => {},
      () => {},
    );
    queue.append("Спокойной ночи.");
    await vi.advanceTimersByTimeAsync(1200);
    expect(synthesize.mock.calls[0]?.[0]).toBe("Спокойной ночи.");
    queue.close();
  });
  it("hands the word over only after a question with nothing left behind it", async () => {
    expect(handsOver("Это была большая волна. Ты испугался?")).toBe(true);
    expect(handsOver("Это была большая волна.")).toBe(false);
    expect(handsOver("Ты испугался?", " Или тебе было")).toBe(false);
    vi.useFakeTimers();
    const events: { type: string; handover?: boolean }[] = [];
    const queue = createLiveSpeechQueue(
      (e) => events.push(e as { type: string }),
      () => {},
    );
    queue.append("Это была очень большая и шумная морская волна.");
    await vi.advanceTimersByTimeAsync(380);
    queue.append(" Ты испугался?");
    await vi.advanceTimersByTimeAsync(380);
    expect(events.filter((e) => e.type === "app.speech.pending").map((e) => e.handover)).toEqual([
      false,
      true,
    ]);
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
    await vi.advanceTimersByTimeAsync(1200);
    expect(synthesize).toHaveBeenCalledWith(
      "Потому что на самом деле маяк светил для кораблей.",
      expect.anything(),
    );
    queue.close();
  });
  it("starts a short completed greeting while its following question is still arriving", async () => {
    vi.useFakeTimers();
    const queue = createLiveSpeechQueue(
      () => {},
      () => {},
    );
    queue.append("Здравствуй, Антоша! Как прошёл ");
    queue.append("твой вечер?");
    await vi.advanceTimersByTimeAsync(1200);
    expect(synthesize).toHaveBeenCalledTimes(2);
    expect(synthesize.mock.calls.map((call) => call[0])).toEqual([
      "Здравствуй, Антоша!",
      "Как прошёл твой вечер?",
    ]);
    queue.close();
  });
  it("keeps decimal notation inside a complete phrase", async () => {
    vi.useFakeTimers();
    const queue = createLiveSpeechQueue(
      () => {},
      () => {},
    );
    queue.append("Там было 2.5 метра.");
    await vi.advanceTimersByTimeAsync(1200);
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
    await vi.advanceTimersByTimeAsync(1200);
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
    await vi.advanceTimersByTimeAsync(1200);
    queue.append(" Два.");
    await vi.advanceTimersByTimeAsync(1200);
    queue.append(" Три.");
    await vi.advanceTimersByTimeAsync(1200);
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
    await vi.advanceTimersByTimeAsync(1200);
    await Promise.all(work);
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(events.at(-1)).toMatchObject({ revision: 1, final: true });
    queue.close();
  });
  it("always finishes speech that has begun: a caller turn and the story bridge never cut it", async () => {
    vi.useFakeTimers();
    synthesize.mockImplementation(async () => new Blob(["audio"]));
    const events: { type?: string; handoff?: boolean; sequence?: number }[] = [];
    const queue = createLiveSpeechQueue(
      (e) => events.push(e),
      () => {},
    );
    queue.append("Я слышал, что ты строил мост из кубиков. Он был длин");
    expect(queue.discardUnvoiced()).toBe(" Он был длин");
    queue.handoff("Устраивайся, я начинаю складывать сказку.");
    await vi.advanceTimersByTimeAsync(2000);
    expect(events.some((event) => event.type === "app.speech.interrupted")).toBe(false);
    const chunks = events.filter((event) => event.type === "app.speech.chunk");
    expect(chunks.map((event) => event.handoff)).toEqual([false, true]);
    expect(synthesize.mock.calls.map((call) => call[0])).toEqual([
      "Я слышал, что ты строил мост из кубиков.",
      "Устраивайся, я начинаю складывать сказку.",
    ]);
    queue.close();
  });
  it("voices nothing new while the story decision is pending, then speaks or drops it whole", async () => {
    vi.useFakeTimers();
    synthesize.mockImplementation(async () => new Blob(["audio"]));
    const events: { type?: string; handoff?: boolean }[] = [];
    const queue = createLiveSpeechQueue(
      (e) => events.push(e),
      () => {},
    );
    queue.hold();
    queue.append("А про кого будет сказка?");
    await vi.advanceTimersByTimeAsync(2000);
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(events).toEqual([]);
    queue.release();
    await vi.advanceTimersByTimeAsync(10);
    expect(events.map((event) => event.type)).toEqual(["app.speech.pending", "app.speech.chunk"]);
    events.length = 0;
    queue.hold();
    queue.append("А про кого будет сказка?");
    queue.append(" Представь, что антенна ловит");
    await vi.advanceTimersByTimeAsync(2000);
    expect(queue.discardUnvoiced()).toBe("А про кого будет сказка? Представь, что антенна ловит");
    queue.handoff("Устраивайся, я начинаю складывать сказку.");
    await vi.advanceTimersByTimeAsync(2000);
    expect(events.map((event) => [event.type, event.handoff])).toEqual([
      ["app.speech.pending", true],
      ["app.speech.chunk", true],
    ]);
    queue.close();
  });
});
