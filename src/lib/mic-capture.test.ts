import { describe, expect, it } from "vitest";
import { resampleBlock } from "./mic-capture";

describe("caller audio resampling", () => {
  it("keeps the pitch and joins consecutive blocks without a seam", () => {
    const from = 48_000;
    const to = 44_100;
    const tone = (index: number) => Math.sin((2 * Math.PI * 440 * index) / from);
    const state = { position: 0, previous: 0 };
    const out: number[] = [];
    const block = new Float32Array(128);
    const buffer = new Float32Array(256);
    for (let start = 0; start < from / 10; start += block.length) {
      for (let i = 0; i < block.length; i++) block[i] = tone(start + i);
      const written = resampleBlock(block, buffer, from / to, state);
      out.push(...buffer.subarray(0, written));
    }
    // A tenth of a second in, a tenth of a second out, at the new rate.
    expect(Math.abs(out.length - to / 10)).toBeLessThan(140);
    // Every output sample sits on the same 440 Hz tone: no jump at block borders.
    const worst = out.reduce(
      (max, value, index) =>
        Math.max(max, Math.abs(value - Math.sin((2 * Math.PI * 440 * index) / to))),
      0,
    );
    expect(worst).toBeLessThan(0.01);
  });
});
