import { describe, expect, it } from "vitest";
import { narrationEnding } from "./narration-ending";

describe("Final narration softening", () => {
  it("leaves every non-final scene at normal volume and speed", () => {
    expect(narrationEnding(99, 100, false)).toEqual({ volume: 1, rate: 1 });
  });
  it("keeps final words at 100 percent volume and unaltered pitch", () => {
    expect(narrationEnding(80, 100, true)).toEqual({ volume: 1, rate: 1 });
    const middle = narrationEnding(90, 100, true);
    const ending = narrationEnding(100, 100, true);
    expect(middle).toEqual({ volume: 1, rate: 1 });
    expect(ending).toEqual({ volume: 1, rate: 1 });
  });
  it("keeps short scene beginnings and unknown-duration audio unchanged", () => {
    expect(narrationEnding(0, 4, true)).toEqual({ volume: 1, rate: 1 });
    expect(narrationEnding(20, NaN, true)).toEqual({ volume: 1, rate: 1 });
    expect(narrationEnding(20, Infinity, true)).toEqual({ volume: 1, rate: 1 });
    expect(narrationEnding(0, 0, true)).toEqual({ volume: 1, rate: 1 });
  });
  it("restores the correct softening after seeking or resuming the ending", () => {
    const end = narrationEnding(98, 100, true);
    expect(narrationEnding(98, 100, true)).toEqual(end);
    expect(narrationEnding(25, 100, true)).toEqual({ volume: 1, rate: 1 });
  });
});
