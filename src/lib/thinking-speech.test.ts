import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThinkingSpeechPlayer, thinkingCueOrder } from "./thinking-speech";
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
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(new Uint8Array([1]))),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("non-overlapping audible thinking", () => {
  it("varies order between requests and never repeats a clip within one wait", () => {
    expect(new Set(thinkingCueOrder("request-a")).size).toBe(6);
    expect(thinkingCueOrder("request-a")).not.toEqual(thinkingCueOrder("request-b"));
  });
  it("starts after eight seconds and lets the current sentence finish before narration", async () => {
    const player = new ThinkingSpeechPlayer();
    player.unlock();
    player.start("one-request");
    await vi.advanceTimersByTimeAsync(7999);
    expect(nodes).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(nodes).toHaveLength(1);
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
  it("cancellation silences current speech immediately and prevents late cues", async () => {
    const player = new ThinkingSpeechPlayer();
    player.unlock();
    player.start("cancel-request");
    await vi.advanceTimersByTimeAsync(8000);
    player.stop();
    expect(nodes[0]?.stop).toHaveBeenCalledTimes(1);
    expect(nodes[0]?.onended).toBeNull();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(nodes).toHaveLength(1);
    player.close();
  });
  it("stops after six distinct cues instead of an endless repeating status loop", async () => {
    const player = new ThinkingSpeechPlayer();
    player.unlock();
    player.start("bounded-request");
    for (let index = 0; index < 6; index++) {
      await vi.advanceTimersByTimeAsync(8000);
      nodes[index]?.onended?.();
    }
    await vi.advanceTimersByTimeAsync(60_000);
    expect(nodes).toHaveLength(6);
    player.close();
  });
});
