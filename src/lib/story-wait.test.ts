import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { StoryFailed, waitForStory } from "./story-wait";

const never = () => new Promise<never>(() => {});
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("waiting for a story", () => {
  it("a dropped connection does not fail the story: the saved request delivers it", async () => {
    const poll = vi
      .fn()
      .mockResolvedValueOnce({ id: "r", status: "running", story_id: null })
      .mockResolvedValue({ id: "r", status: "saved", story_id: "s" });
    const result = waitForStory("r", {
      open: () => Promise.reject(new TypeError("Failed to fetch")),
      poll,
    });
    await vi.advanceTimersByTimeAsync(5000);
    await expect(result).resolves.toEqual({ storyId: "s" });
    expect(poll).toHaveBeenCalledTimes(2);
  });
  it("takes the story from the open connection without waiting for a check", async () => {
    const poll = vi.fn(never);
    await expect(
      waitForStory("r", { open: async () => ({ storyId: "s" }), poll }),
    ).resolves.toEqual({ storyId: "s" });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(poll).not.toHaveBeenCalled();
  });
  it("keeps watching when another connection is already writing the story", async () => {
    const result = waitForStory("r", {
      open: async () => ({ running: true }),
      poll: async () => ({ id: "r", status: "saved", story_id: "s" }),
    });
    await vi.advanceTimersByTimeAsync(2500);
    await expect(result).resolves.toEqual({ storyId: "s" });
  });
  it("fails on a definite refusal, a failed request or an overdue one, and ignores other requests", async () => {
    await expect(
      waitForStory("r", { open: () => Promise.reject(new StoryFailed("нет")), poll: never }),
    ).rejects.toThrow("нет");
    const failed = waitForStory("r", {
      open: never,
      poll: async () => ({ id: "r", status: "error", story_id: null }),
    });
    const failure = expect(failed).rejects.toBeInstanceOf(StoryFailed);
    await vi.advanceTimersByTimeAsync(2500);
    await failure;
    const overdue = waitForStory("r", {
      open: never,
      poll: async () => ({ id: "other", status: "saved", story_id: "x" }),
      limitMs: 10_000,
    });
    const late = expect(overdue).rejects.toBeInstanceOf(StoryFailed);
    await vi.advanceTimersByTimeAsync(10_000);
    await late;
  });
});
