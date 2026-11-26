import { afterEach, describe, expect, it } from "vitest";
import { legacyUniverse } from "./store";
import { createDemoWorld as createSeed } from "@/test/demo-world";
afterEach(() => {
  localStorage.removeItem("story-universe-v1");
  localStorage.removeItem("story-universe-v1-owner");
});
describe("fresh account privacy", () => {
  it("does not inherit an unclaimed browser world after fresh registration", () => {
    localStorage.setItem("story-universe-v1", JSON.stringify(createSeed()));
    expect(legacyUniverse("new-account")).toBeNull();
  });
  it("does not inherit the deleted account's browser world", () => {
    localStorage.setItem("story-universe-v1", JSON.stringify(createSeed()));
    localStorage.setItem("story-universe-v1-owner", "deleted-account");
    expect(legacyUniverse("new-account")).toBeNull();
  });
});
