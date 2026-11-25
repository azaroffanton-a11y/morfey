import { afterEach, describe, expect, it, vi } from "vitest";
import { LiveSpeechPlayer } from "./live-speech-player";
import { AudioBusMock } from "@/test/audio-bus-mock";

afterEach(() => {
  vi.unstubAllGlobals();
});
describe("Yandex dialogue playback", () => {
  it("schedules decoded replies at full gain and marks handoff complete only after audio ends", async () => {
    const events: object[] = [];
    const nodes: {
      start: ReturnType<typeof vi.fn>;
      stop: ReturnType<typeof vi.fn>;
      onended: (() => void) | null;
    }[] = [];
    class Context extends AudioBusMock {
      state = "running";
      currentTime = 0;
      destination = {};
      resume = async () => {};
      close = async () => {};
      decodeAudioData = async () => ({ duration: 4 });
      createAnalyser() {
        return {
          fftSize: 256,
          connect: vi.fn(),
          disconnect: vi.fn(),
          getByteTimeDomainData: vi.fn(),
        };
      }
      createBufferSource() {
        const node = {
          buffer: null,
          context: this,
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
    const player = new LiveSpeechPlayer((e) => events.push(e));
    player.unlock();
    player.receive({ type: "app.speech.pending", revision: 0, sequence: 1 });
    expect(player.busy).toBe(true);
    player.receive({
      type: "app.speech.chunk",
      revision: 0,
      sequence: 1,
      data: "YXVkaW8=",
      final: true,
      handoff: true,
    });
    await vi.waitFor(() => expect(nodes).toHaveLength(1));
    expect(nodes[0]?.start).toHaveBeenCalledWith(0.16);
    expect(events).not.toContainEqual({ type: "app.speech.handoff.completed" });
    player.receive({
      type: "app.speech.pending",
      revision: 0,
      sequence: 2,
    });
    player.receive({
      type: "app.speech.chunk",
      revision: 0,
      sequence: 2,
      data: "YXVkaW8=",
      final: true,
      handoff: false,
    });
    await vi.waitFor(() => expect(nodes).toHaveLength(2));
    expect(nodes[1]?.start).toHaveBeenCalledWith(4.16);
    nodes[0]?.onended?.();
    expect(events).toContainEqual({ type: "app.speech.handoff.completed" });
    player.close();
  });
  it("rejects late chunks from interrupted speech and never emits false handoff completion", async () => {
    const events: object[] = [];
    const player = new LiveSpeechPlayer((e) => events.push(e));
    player.receive({ type: "app.speech.interrupted", revision: 2 });
    player.receive({
      type: "app.speech.chunk",
      revision: 1,
      sequence: 1,
      data: "YXVkaW8=",
      final: true,
      handoff: true,
    });
    expect(player.busy).toBe(false);
    expect(events).toEqual([]);
    player.close();
  });
});
