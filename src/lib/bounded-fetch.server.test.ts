import { describe, expect, it, vi } from "vitest";
import { BACKEND_FILE_LIMIT_MS, BACKEND_LIMIT_MS, backendLimit, boundedFetch } from "./bounded-fetch.server";

// A backend that accepts the request and never answers.
const silent = ((_input: RequestInfo | URL, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
  })) as typeof fetch;

describe("requests to the account's backend", () => {
  it("fail instead of waiting forever for a silent backend", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const request = boundedFetch(() => 20, silent);
    await expect(
      request("https://x.invalid/rest/v1/rpc/finish_voice_knowledge"),
    ).rejects.toThrow();
    expect(log).toHaveBeenCalledWith("Backend request timed out", {
      area: "rpc/finish_voice_knowledge",
    });
    log.mockRestore();
  });
  it("never name a file path, which carries the account id", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(
      boundedFetch(() => 20, silent)("https://x.invalid/storage/v1/object/bucket/account/1.mp3"),
    ).rejects.toThrow();
    expect(JSON.stringify(log.mock.calls)).not.toContain("account");
    log.mockRestore();
  });
  it("still obey the caller's own cancellation", async () => {
    const caller = new AbortController();
    const pending = boundedFetch(() => 60_000, silent)("https://x.invalid/rest/v1/t", {
      signal: caller.signal,
    });
    caller.abort();
    await expect(pending).rejects.toThrow();
  });
  it("give recordings more time than queries", () => {
    expect(backendLimit("https://x.invalid/rest/v1/rpc/read_universe")).toBe(BACKEND_LIMIT_MS);
    expect(backendLimit("https://x.invalid/storage/v1/object/b/a/0.mp3")).toBe(BACKEND_FILE_LIMIT_MS);
  });
  it("write a slow answer and a broken connection to the journal without the file path", async () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const late = (async () => {
      await new Promise((resolve) => setTimeout(resolve, 1_800));
      return new Response("{}");
    }) as typeof fetch;
    vi.useFakeTimers();
    const slow = boundedFetch(() => 60_000, late)("https://x.invalid/rest/v1/rpc/read_universe", {
      method: "POST",
    });
    await vi.advanceTimersByTimeAsync(2_000);
    vi.useRealTimers();
    await slow;
    const reset = (async () => {
      throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNRESET" } });
    }) as typeof fetch;
    await expect(
      boundedFetch(() => 60_000, reset)("https://x.invalid/storage/v1/object/bucket/account/1.mp3", {
        method: "POST",
      }),
    ).rejects.toThrow();
    const lines = log.mock.calls.map((call) => [call[0], JSON.parse(String(call[1]))]);
    expect(lines[0]).toEqual([
      "Evening",
      expect.objectContaining({ step: "backend", area: "rpc/read_universe", outcome: "slow", status: 200 }),
    ]);
    expect(lines[1]).toEqual([
      "Evening",
      expect.objectContaining({ area: "storage/file", method: "POST", outcome: "failed", cause: "ECONNRESET" }),
    ]);
    expect(JSON.stringify(lines)).not.toContain("account");
    log.mockRestore();
    errors.mockRestore();
  });
  it("leave a quick successful answer out of the journal", async () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    await boundedFetch(() => 60_000, (async () => new Response("{}")) as typeof fetch)(
      "https://x.invalid/rest/v1/rpc/read_universe",
    );
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });
});
