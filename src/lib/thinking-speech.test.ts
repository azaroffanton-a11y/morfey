import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThinkingSpeechPlayer, WAITING_FIRST_DELAY, WAITING_GAP } from "./thinking-speech";
import { AudioBusMock } from "@/test/audio-bus-mock";

const nodes: {
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  onended: (() => void) | null;
}[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  nodes.length = 0;
  class Context extends AudioBusMock {
    state = "running";
    destination = {};
    resume = vi.fn(async () => {});
    close = vi.fn(async () => {});
    decodeAudioData = vi.fn(async () => ({ duration: 4 }));
    createAnalyser() {
      return { connect: vi.fn(), disconnect: vi.fn(), getByteTimeDomainData: vi.fn() };
    }
    createBufferSource() {
      const node = {
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        onended: null as (() => void) | null,
      };
      nodes.push(node);
      return node;
    }
  }
  vi.stubGlobal("AudioContext", Context);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const loader = (count: number) =>
  vi.fn(async (index: number) => (index < count ? new Uint8Array([1]).buffer : null));

describe("spoken reminders while the story is being written", () => {
  it("speaks right after the transition and spreads the next lines over the wait", async () => {
    const player = new ThinkingSpeechPlayer();
    player.unlock();
    player.start(loader(8));
    await vi.advanceTimersByTimeAsync(WAITING_FIRST_DELAY - 1);
    expect(nodes).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(nodes).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(20_000); // Still speaking: nothing overlaps.
    expect(nodes).toHaveLength(1);
    nodes[0]?.onended?.();
    await vi.advanceTimersByTimeAsync(WAITING_GAP - 1);
    expect(nodes).toHaveLength(1); // Music between the lines, not a burst of speech.
    await vi.advanceTimersByTimeAsync(1);
    expect(nodes).toHaveLength(2);
    expect(WAITING_FIRST_DELAY).toBeLessThanOrEqual(1_500);
    // Four lines of about four seconds each must reach across a half-minute wait.
    expect(WAITING_GAP).toBeGreaterThanOrEqual(7_000);
    expect(WAITING_GAP).toBeLessThanOrEqual(8_000);
    player.close();
  });
  it("lets the current sentence finish before narration and adds no more", async () => {
    const player = new ThinkingSpeechPlayer();
    player.unlock();
    player.start(loader(8));
    await vi.advanceTimersByTimeAsync(WAITING_FIRST_DELAY);
    let ready = false;
    void player.finish().then(() => {
      ready = true;
    });
    await Promise.resolve();
    expect(ready).toBe(false);
    nodes[0]?.onended?.();
    await Promise.resolve();
    expect(ready).toBe(true);
    expect(nodes[0]?.stop).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(nodes).toHaveLength(1);
    player.close();
  });
  it("cancellation silences current speech immediately and prevents late reminders", async () => {
    const player = new ThinkingSpeechPlayer();
    player.unlock();
    player.start(loader(8));
    await vi.advanceTimersByTimeAsync(WAITING_FIRST_DELAY);
    player.stop();
    expect(nodes[0]?.stop).toHaveBeenCalledTimes(1);
    expect(nodes[0]?.onended).toBeNull();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(nodes).toHaveLength(1);
    player.close();
  });
  it("asks for each reminder once and falls silent when they run out", async () => {
    const load = loader(2);
    const player = new ThinkingSpeechPlayer();
    player.unlock();
    player.start(load);
    await vi.advanceTimersByTimeAsync(WAITING_FIRST_DELAY);
    for (let index = 0; index < 4; index++) {
      nodes[index]?.onended?.();
      await vi.advanceTimersByTimeAsync(WAITING_GAP);
    }
    await vi.advanceTimersByTimeAsync(60_000);
    expect(nodes).toHaveLength(2);
    expect(load.mock.calls.map(([index]) => index)).toEqual([0, 1, 2]);
    player.close();
  });
  it("skips one failed recording and still speaks later reminders without retry", async () => {
    const load = vi.fn(async (index: number) => {
      if (index === 0) throw new Error("Unknown speech outcome");
      return index === 1 ? new Uint8Array([1]).buffer : null;
    });
    const player = new ThinkingSpeechPlayer();
    player.unlock();
    player.start(load);
    await vi.advanceTimersByTimeAsync(WAITING_FIRST_DELAY + WAITING_GAP);
    expect(nodes).toHaveLength(1);
    expect(nodes[0]?.start).toHaveBeenCalledTimes(1);
    expect(load.mock.calls.map(([index]) => index)).toEqual([0, 1]);
    player.close();
  });
  it("purchases no waiting audio if narration is ready before the first line is due", async () => {
    const load = loader(8);
    const player = new ThinkingSpeechPlayer();
    player.unlock();
    player.start(load);
    await vi.advanceTimersByTimeAsync(WAITING_FIRST_DELAY - 1);
    await player.finish();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(load).not.toHaveBeenCalled();
    expect(nodes).toHaveLength(0);
    player.close();
  });
});
