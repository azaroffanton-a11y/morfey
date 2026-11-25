import { describe, expect, it, vi } from "vitest";
import { prefetchNarrationScenes } from "./narration-prefetch";

describe("early preparation of all remaining scenes", () => {
  it("starts two ahead immediately, prepares every remaining scene once and bounds concurrency", async () => {
    let concurrent = 0;
    let maximum = 0;
    const load = vi.fn(async (_scene: number) => {
      maximum = Math.max(maximum, ++concurrent);
      await Promise.resolve();
      concurrent--;
    });
    await prefetchNarrationScenes(1, 7, load, () => true);
    expect(load.mock.calls.map(([scene]) => scene)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(load).toHaveBeenCalledTimes(6);
    expect(maximum).toBe(2);
  });
  it("does not replay a failed or unknown paid request", async () => {
    const load = vi.fn(async (scene: number) => {
      if (scene === 2) throw new Error("unknown");
    });
    await prefetchNarrationScenes(1, 5, load, () => true);
    expect(load.mock.calls.map(([scene]) => scene)).toEqual([1, 2, 3, 4]);
  });
  it("stops starting new requests when playback is cancelled", async () => {
    let active = true;
    const load = vi.fn(async () => {
      active = false;
    });
    await prefetchNarrationScenes(1, 8, load, () => active);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
