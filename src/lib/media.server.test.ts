import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createMedia, MediaError, resetMedia } from "./media.server";

// Runs against a local S3-compatible server: TEST_MEDIA_ENDPOINT with a bucket that exists
// (TEST_MEDIA_BUCKET) and a static key pair. Without them only the scope checks run.
const endpoint = process.env["TEST_MEDIA_ENDPOINT"];
const live = endpoint ? describe : describe.skip;

const ONE = "11111111-1111-4111-8111-111111111111";
const TWO = "22222222-2222-4222-8222-222222222222";
const AREA = "sphere-narration";
const run = `run${Date.now()}`;
const bytesOf = (text: string) => new TextEncoder().encode(text);

describe("media scope", () => {
  it("refuses another account's path before any request is made", async () => {
    const media = createMedia(AREA, ONE);
    const blob = bytesOf("x");
    for (const path of [`${TWO}/${run}/0.mp3`, `${ONE}/../${TWO}/0.mp3`, `/${ONE}/0.mp3`, `${ONE}//0.mp3`, "0.mp3"]) {
      await expect(media.put(path, blob, "audio/mpeg")).rejects.toThrow("Invalid storage scope");
      await expect(media.exists(path)).rejects.toThrow("Invalid storage scope");
      await expect(media.url(path, 60)).rejects.toThrow("Invalid storage scope");
      await expect(media.remove([path])).rejects.toThrow("Invalid storage scope");
    }
    expect(() => createMedia(AREA, "../x")).toThrow("Invalid storage scope");
    expect(() => createMedia("a/b", ONE)).toThrow("Invalid storage scope");
  });
});

live("media against object storage", () => {
  beforeAll(() => {
    resetMedia();
    vi.stubEnv("MEDIA_ENDPOINT", endpoint ?? "");
    vi.stubEnv("MEDIA_BUCKET", process.env["TEST_MEDIA_BUCKET"] ?? "");
    vi.stubEnv("MEDIA_ACCESS_KEY_ID", process.env["TEST_MEDIA_ACCESS_KEY_ID"] ?? "");
    vi.stubEnv("MEDIA_SECRET_ACCESS_KEY", process.env["TEST_MEDIA_SECRET_ACCESS_KEY"] ?? "");
  });
  afterAll(async () => {
    for (const owner of [ONE, TWO]) {
      const media = createMedia(AREA, owner);
      await media.remove(await media.list());
    }
    vi.unstubAllEnvs();
    resetMedia();
  });

  it("stores a recording, finds it, returns the same bytes and removes it", async () => {
    const media = createMedia(AREA, ONE);
    const path = `${ONE}/${run}/0.mp3`;
    const bytes = new Uint8Array(70_000).map((_, index) => index % 251);
    expect(await media.exists(path)).toBe(false);
    await media.put(path, bytes, "audio/mpeg");
    expect(await media.exists(path)).toBe(true);
    const stored = await fetch(await media.url(path, 60));
    expect(Array.from(new Uint8Array(await stored.arrayBuffer()))).toEqual(Array.from(bytes));
    await media.put(`${ONE}/${run}/empty.mp3`, new Uint8Array(0), "audio/mpeg");
    expect(await media.exists(`${ONE}/${run}/empty.mp3`)).toBe(false);
    await media.remove([path]);
    expect(await media.exists(path)).toBe(false);
    // Removing again is not an error.
    await media.remove([path]);
  });

  it("gives a link that opens without credentials and stops at a wrong signature", async () => {
    const media = createMedia(AREA, ONE);
    const path = `${ONE}/${run}/1.mp3`;
    await media.put(path, bytesOf("voice"), "audio/mpeg");
    const link = await media.url(path, 3600);
    const opened = await fetch(link);
    expect(opened.status).toBe(200);
    expect(await opened.text()).toBe("voice");
    const bare = await fetch(link.split("?")[0] ?? "");
    expect(bare.status).toBe(403);
    const forged = await fetch(link.replace(/X-Amz-Signature=[0-9a-f]{8}/, "X-Amz-Signature=00000000"));
    expect(forged.status).toBe(403);
  });

  it("lists only the account's own files", async () => {
    const one = createMedia(AREA, ONE);
    const two = createMedia(AREA, TWO);
    await one.put(`${ONE}/${run}/2.mp3`, bytesOf("a"), "audio/mpeg");
    await one.put(`${ONE}/${run}-b/0.mp3`, bytesOf("b"), "audio/mpeg");
    await two.put(`${TWO}/${run}/0.mp3`, bytesOf("c"), "audio/mpeg");
    const mine = await one.list();
    expect(mine).toEqual(expect.arrayContaining([`${ONE}/${run}/2.mp3`, `${ONE}/${run}-b/0.mp3`]));
    expect(mine.every((path) => path.startsWith(`${ONE}/`))).toBe(true);
    expect(await two.list()).toEqual([`${TWO}/${run}/0.mp3`]);
    await one.remove(mine);
    expect(await one.list()).toEqual([]);
    expect(await two.list()).toEqual([`${TWO}/${run}/0.mp3`]);
  });

  it("names a refusal by status without the path", async () => {
    resetMedia();
    vi.stubEnv("MEDIA_SECRET_ACCESS_KEY", "wrong-secret");
    const failure = await createMedia(AREA, ONE)
      .put(`${ONE}/${run}/9.mp3`, bytesOf("x"), "audio/mpeg")
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(MediaError);
    expect((failure as MediaError).status).toBe(403);
    expect((failure as MediaError).message).not.toContain(ONE);
    vi.stubEnv("MEDIA_SECRET_ACCESS_KEY", process.env["TEST_MEDIA_SECRET_ACCESS_KEY"] ?? "");
    resetMedia();
  });
});
