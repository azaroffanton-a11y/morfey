import { describe, expect, it } from "vitest";
import { STORY_MODEL } from "./story-generation.server";
import { assertTestModel, EVENING_LIMITS, reserveRun, testAuthor } from "../../scripts/experiments/policy";

describe("owner's economical experiment policy", () => {
  it("writes with the production author by default and permits Opus as a comparator", () => {
    expect(testAuthor()).toBe("anthropic/claude-sonnet-5-5");
    expect(testAuthor()).toBe(STORY_MODEL);
    expect(testAuthor("anthropic/claude-opus-5-5")).toBe("anthropic/claude-opus-5-5");
  });
  it("rejects any other experimental author before inference", () => {
    expect(() => testAuthor("anthropic/claude-haiku-5-5")).toThrow("allowed Sonnet or Opus");
    expect(() => testAuthor("openai/gpt-6-astra")).toThrow("allowed Sonnet or Opus");
  });
  it("allows fifteen child turns in one test evening", () => {
    expect(EVENING_LIMITS.childTurns).toBe(15);
  });
  it.each(["openai/gpt-5.5-pro", "openai/gpt-5.4-pro", "anthropic/claude-fable-5-1", "openai/gpt-6-astra", "openai/gpt-6.2-astra"])("excludes %s", (model) => {
    expect(() => assertTestModel(model)).toThrow("not allowed");
  });
  it("retains the quality-first author as a permitted comparator", () => {
    expect(() => assertTestModel("anthropic/claude-opus-5-5")).not.toThrow();
  });
  it("blocks over-budget runs before calls start", () => {
    expect(() => reserveRun([0.06, 0.05], 0.1)).toThrow("exceeds");
    expect(reserveRun([0.02, 0.03], 0.1)).toBeCloseTo(0.05);
  });
  it("blocks unbounded fanout", () => {
    expect(() => reserveRun([0.01, 0.01, 0.01], 0.1)).toThrow("two");
  });
});