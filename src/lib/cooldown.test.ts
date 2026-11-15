import { describe, expect, it } from "vitest";
import { canCreateStory, msUntilNextStory, COOLDOWN_MS } from "./cooldown";

const base = new Date("2026-01-01T20:00:00Z").getTime();
const H = 3600_000;

describe("temporarily unlimited stories", () => {
  it("allows the first story when none was generated", () => {
    expect(canCreateStory(null, base)).toBe(true);
  });
  it("allows the next story immediately after the previous one", () => {
    expect(COOLDOWN_MS).toBe(0);
    expect(canCreateStory(new Date(base).toISOString(), base)).toBe(true);
    expect(msUntilNextStory(new Date(base).toISOString(), base)).toBe(0);
  });
  it("allows a new story exactly 18 hours later", () => {
    expect(canCreateStory(new Date(base).toISOString(), base + 18 * H)).toBe(true);
  });
});
