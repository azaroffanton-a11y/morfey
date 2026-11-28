import { describe, expect, it } from "vitest";
import { normalizeSpeechBuffer, narrationPlaybackBuffer, SpeechLeveler } from "./speech-playback";

function recording(amplitude: number, silence = 0) {
  const samples = Float32Array.from({ length: 2000 }, (_, i) =>
    i < silence ? 0 : i % 2 ? amplitude : -amplitude,
  );
  return {
    numberOfChannels: 1,
    length: samples.length,
    sampleRate: 1000,
    duration: 2,
    getChannelData: (_channel: number) => samples,
    copyFromChannel: (destination: Float32Array, _channel: number, offset = 0) =>
      destination.set(samples.subarray(offset, offset + destination.length)),
    copyToChannel: (source: Float32Array, _channel: number, offset = 0) =>
      samples.set(source, offset),
  } satisfies AudioBuffer;
}
describe("matching audible voice level", () => {
  it("matches active speech in a short reply and a quieter scene despite long pauses", () => {
    const dialog = recording(0.2);
    const story = recording(0.06, 1000);
    normalizeSpeechBuffer(dialog);
    normalizeSpeechBuffer(story);
    expect(Math.abs(dialog.getChannelData(0)[1501] ?? 0)).toBeCloseTo(0.19, 5);
    expect(Math.abs(story.getChannelData(0)[1501] ?? 0)).toBeCloseTo(0.19, 5);
    expect(story.getChannelData(0)[10]).toBe(0);
  });
  it("never amplifies speech peaks above 0.95", () => {
    const buffer = recording(0.02);
    buffer.getChannelData(0)[500] = 0.9;
    normalizeSpeechBuffer(buffer);
    expect(Math.max(...buffer.getChannelData(0))).toBeLessThanOrEqual(0.951);
  });
  it("leaves silence unchanged without dividing by zero", () => {
    const silent = recording(0);
    expect(normalizeSpeechBuffer(silent)).toBe(1);
    expect(silent.getChannelData(0).every((sample) => sample === 0)).toBe(true);
  });
  it("trims boundary silence but preserves final tail and all spoken samples", () => {
    const buffer = recording(0.1, 500);
    const createBuffer = (_channels: number, length: number) => ({
      length,
      duration: length / 1000,
      copyToChannel: () => {},
    });
    const ctx = { createBuffer } as unknown as AudioContext;
    const final = narrationPlaybackBuffer(ctx, buffer, true);
    expect(final.length).toBe(1650); // Max 350 ms leading trim, no final trailing trim.
  });
  it("keeps one level across a reply instead of re-levelling a short quiet piece", () => {
    const leveler = new SpeechLeveler();
    const long = recording(0.1);
    const first = leveler.apply(long);
    const short = recording(0.05);
    const second = leveler.apply(short);
    // On its own the quiet piece would be doubled; within the call the level barely moves.
    expect(second / first).toBeLessThan(1.3);
    expect(Math.abs(short.getChannelData(0)[1000] ?? 0)).toBeLessThan(0.13);
    expect(Math.abs(short.getChannelData(0)[0] ?? 1)).toBe(0); // Soft edge, no click at the splice.
  });
});
