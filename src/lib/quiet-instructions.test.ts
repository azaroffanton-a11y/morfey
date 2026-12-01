import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REPLY_ABSENT_MS, REPLY_SETTLED_MS, createQuietInstructions } from "./quiet-instructions";

describe("reminders to the voice model", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("never lands while the reply is still being produced", () => {
    const sent: string[] = [];
    const quiet = createQuietInstructions((content) => sent.push(content));
    quiet.queue("offer");
    for (let word = 0; word < 10; word++) {
      vi.advanceTimersByTime(REPLY_SETTLED_MS - 1);
      quiet.replyHeard();
    }
    expect(sent).toEqual([]);
    vi.advanceTimersByTime(REPLY_SETTLED_MS);
    expect(sent).toEqual(["offer"]);
  });

  it("is delivered once when the model stays silent", () => {
    const sent: string[] = [];
    const quiet = createQuietInstructions((content) => sent.push(content));
    quiet.queue("offer");
    vi.advanceTimersByTime(REPLY_ABSENT_MS);
    quiet.replyHeard();
    vi.advanceTimersByTime(REPLY_ABSENT_MS * 2);
    expect(sent).toEqual(["offer"]);
  });

  it("drops an undelivered reminder when the talk has moved on", () => {
    const sent: string[] = [];
    const quiet = createQuietInstructions((content) => sent.push(content));
    quiet.queue("offer");
    quiet.clear();
    vi.advanceTimersByTime(REPLY_ABSENT_MS * 2);
    expect(sent).toEqual([]);
  });
});
