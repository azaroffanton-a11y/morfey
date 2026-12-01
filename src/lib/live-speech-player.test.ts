import { afterEach, describe, expect, it, vi } from "vitest";
import { LiveSpeechPlayer, microphoneOpen } from "./live-speech-player";
import { AudioBusMock } from "@/test/audio-bus-mock";
import { REALTIME_SAMPLE_RATE } from "./realtime-audio";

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
    expect(nodes[0]?.start).toHaveBeenCalledWith(0.06);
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
    expect(nodes[1]?.start.mock.calls[0]?.[0]).toBeCloseTo(4.36);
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

describe("live dialogue replies", () => {
  it("joins the pieces of one reply sample to sample and stays busy until its end is announced", async () => {
    const nodes: { start: ReturnType<typeof vi.fn>; onended: (() => void) | null }[] = [];
    class Context extends AudioBusMock {
      state = "running";
      currentTime = 0;
      destination = {};
      resume = async () => {};
      close = async () => {};
      createAnalyser() {
        return {
          fftSize: 256,
          connect: vi.fn(),
          disconnect: vi.fn(),
          getByteTimeDomainData: vi.fn(),
        };
      }
      createBuffer(channels: number, length: number, sampleRate: number) {
        const samples = new Float32Array(length);
        return {
          numberOfChannels: channels,
          length,
          sampleRate,
          duration: length / sampleRate,
          getChannelData: () => samples,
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
    const player = new LiveSpeechPlayer(() => {});
    player.unlock();
    // One second of 16-bit audio at the live rate, sent as two wire frames.
    const piece = btoa(String.fromCharCode(...new Uint8Array(REALTIME_SAMPLE_RATE * 2).fill(1)));
    const half = Math.floor(piece.length / 8) * 4;
    const reply = { revision: 0, sequence: 1 };
    player.receive({ type: "app.speech.pending", ...reply, handover: false });
    player.receive({
      type: "app.speech.audio",
      ...reply,
      data: piece.slice(0, half),
      final: false,
    });
    expect(nodes).toHaveLength(0);
    player.receive({ type: "app.speech.audio", ...reply, data: piece.slice(half), final: true });
    player.receive({ type: "app.speech.audio", ...reply, data: piece, final: true });
    await vi.waitFor(() => expect(nodes).toHaveLength(2));
    expect(nodes[0]?.start).toHaveBeenCalledWith(0.06);
    // The second piece starts exactly where the first ends: no sentence gap inside a reply.
    expect(nodes[1]?.start.mock.calls[0]?.[0]).toBeCloseTo(1.06);
    nodes.forEach((node) => node.onended?.());
    // Everything received has sounded, yet the reply is still open: the microphone waits.
    expect(player.busy).toBe(true);
    expect(player.handedOver).toBe(false);
    player.receive({ type: "app.speech.end", ...reply, handover: true });
    await vi.waitFor(() => expect(player.busy).toBe(false));
    expect(player.handedOver).toBe(true);
    player.close();
  });
});

describe("listening only after the Sphere finishes", () => {
  const idle = { muted: false, speechBusy: false, sinceSpeechMs: 10_000, guardedMs: 0 };
  it("never reopens capture during preparation even after the speech guard expires", () => {
    expect(microphoneOpen({ ...idle, preparingStory: true, guardedMs: 90_000 })).toBe(false);
    expect(microphoneOpen({ ...idle, preparingStory: false, guardedMs: 90_000 })).toBe(true);
  });
  it("keeps the microphone closed while the Sphere speaks and for 220ms after", () => {
    expect(microphoneOpen({ ...idle, speechBusy: true, sinceSpeechMs: 0, guardedMs: 2000 })).toBe(
      false,
    );
    expect(microphoneOpen({ ...idle, sinceSpeechMs: 219 })).toBe(false);
    expect(microphoneOpen({ ...idle, sinceSpeechMs: 220 })).toBe(true);
  });
  it("waits 900ms for the rest of a reply that has not handed the word over", () => {
    const state = { muted: false, speechBusy: false, guardedMs: 3000, handedOver: false };
    expect(microphoneOpen({ ...state, sinceSpeechMs: 899 })).toBe(false);
    expect(microphoneOpen({ ...state, sinceSpeechMs: 900 })).toBe(true);
    expect(microphoneOpen({ ...state, handedOver: true, sinceSpeechMs: 220 })).toBe(true);
  });
  it("never opens a parent-muted microphone and never stays closed past 45 seconds", () => {
    expect(microphoneOpen({ ...idle, muted: true })).toBe(false);
    expect(microphoneOpen({ ...idle, speechBusy: true, sinceSpeechMs: 0, guardedMs: 45_001 })).toBe(
      true,
    );
  });
});
