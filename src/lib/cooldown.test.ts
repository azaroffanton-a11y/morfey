import { describe, expect, it } from "vitest";
import { canCreateStory, msUntilNextStory } from "./cooldown";

const base = new Date("2026-01-01T20:00:00Z").getTime();
const H = 3600_000;

describe("18-hour story limit", () => {
  it("allows the first story when none was generated", () => {
    expect(canCreateStory(null, base)).toBe(true);
  });
  it("blocks a second story 17 hours later", () => {
    expect(canCreateStory(new Date(base).toISOString(), base + 17 * H)).toBe(false);
    expect(msUntilNextStory(new Date(base).toISOString(), base + 17 * H)).toBe(H);
  });
  it("allows a new story exactly 18 hours later", () => {
    expect(canCreateStory(new Date(base).toISOString(), base + 18 * H)).toBe(true);
  });
});
