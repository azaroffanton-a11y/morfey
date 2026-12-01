import { beforeEach, describe, expect, it, vi } from "vitest";
import { createLiveSpeechQueue, handsOver } from "./live-speech.server";

const mocks = vi.hoisted(() => ({ synthesize: vi.fn() }));
vi.mock("./yandex-speech.server", () => ({
  synthesizeSphereSpeech: mocks.synthesize,
  speechBase64: async () => "TVAz",
}));

let events: { type: string; [key: string]: unknown }[];
let work: Promise<unknown>[];
const queue = () =>
  createLiveSpeechQueue(
    (event) => events.push(event as (typeof events)[number]),
    (task) => void work.push(task),
  );
const types = () => events.map((event) => event.type);

beforeEach(() => {
  events = [];
  work = [];
  mocks.synthesize.mockReset().mockResolvedValue(new Blob(["x"]));
});

describe("dialogue replies from the live voice", () => {
  it("announces a reply with its first audio and closes it with who speaks next", () => {
    const speech = queue();
    speech.beginReply();
    speech.text("Красный — быстрый цвет. А он с пропеллером?");
    expect(events).toHaveLength(0);
    speech.audio("AAAA");
    speech.audio("BBBB");
    speech.endReply();
    expect(types()).toEqual([
      "app.speech.pending",
      "app.speech.audio",
      "app.speech.audio",
      "app.speech.end",
    ]);
    expect(events[0]).toMatchObject({ handover: false });
    expect(events.at(-1)).toMatchObject({ handover: true });
  });
  it("does not hand the word over after a statement", () => {
    const speech = queue();
    speech.beginReply();
    speech.text("Мне приятно это слышать.");
    speech.audio("AAAA");
    speech.endReply();
    expect(events.at(-1)).toMatchObject({ type: "app.speech.end", handover: false });
  });
  it("keeps a held reply back whole and lets it through in order on release", () => {
    const speech = queue();
    speech.hold();
    speech.beginReply();
    speech.text("А что было дальше?");
    speech.audio("AAAA");
    speech.endReply();
    expect(events).toHaveLength(0);
    speech.release();
    expect(types()).toEqual(["app.speech.pending", "app.speech.audio", "app.speech.end"]);
  });
  it("drops a held reply nobody heard and reports its text", () => {
    const speech = queue();
    speech.hold();
    speech.beginReply();
    speech.text("Хочешь сказку?");
    speech.audio("AAAA");
    expect(speech.discardUnvoiced()).toBe("Хочешь сказку?");
    // The rest of that reply still arrives from the provider and is ignored.
    speech.audio("BBBB");
    speech.endReply();
    expect(events).toHaveLength(0);
  });
  it("never drops a reply that is already sounding", () => {
    const speech = queue();
    speech.beginReply();
    speech.text("Жук любит греться");
    speech.audio("AAAA");
    expect(speech.discardUnvoiced()).toBe("");
    speech.audio("BBBB");
    speech.endReply();
    expect(types()).toEqual([
      "app.speech.pending",
      "app.speech.audio",
      "app.speech.audio",
      "app.speech.end",
    ]);
  });
  it("closes a sounding reply the provider withdrew and forgets an unheard one", () => {
    const speech = queue();
    speech.beginReply();
    speech.text("Башня");
    speech.audio("AAAA");
    expect(speech.cancelReply()).toBe("");
    expect(events.at(-1)).toMatchObject({ type: "app.speech.end" });
    speech.hold();
    speech.beginReply();
    speech.text("Башня — это здорово.");
    expect(speech.cancelReply()).toBe("Башня — это здорово.");
    expect(types().filter((type) => type === "app.speech.pending")).toHaveLength(1);
  });
  it("splits a long piece into wire frames the browser can join again", () => {
    const speech = queue();
    speech.beginReply();
    speech.audio("A".repeat(70_000));
    const frames = events.filter((event) => event.type === "app.speech.audio");
    expect(frames.map((frame) => (frame["data"] as string).length)).toEqual([
      32_000, 32_000, 6_000,
    ]);
    expect(frames.map((frame) => frame["final"])).toEqual([false, false, true]);
  });
});

describe("the story bridge", () => {
  it("is synthesized once with the narration profile, behind what was said", async () => {
    const speech = queue();
    speech.beginReply();
    speech.audio("AAAA");
    speech.endReply();
    speech.handoff("Сказка уже собирается.");
    await Promise.all(work);
    expect(mocks.synthesize).toHaveBeenCalledTimes(1);
    expect(mocks.synthesize.mock.calls[0]?.[1]).toMatchObject({ narration: true });
    expect(types().slice(-2)).toEqual(["app.speech.pending", "app.speech.chunk"]);
    expect(events.at(-1)).toMatchObject({ handoff: true, final: true });
  });
  it("drops the unheard reply to the consent before the bridge", async () => {
    const speech = queue();
    speech.hold();
    speech.beginReply();
    speech.text("Тогда слушай.");
    speech.audio("AAAA");
    speech.handoff("Сказка уже собирается.");
    await Promise.all(work);
    expect(types()).toEqual(["app.speech.pending", "app.speech.chunk"]);
  });
  it("is skipped, never retried, when synthesis fails or the bridge is empty", async () => {
    const speech = queue();
    speech.handoff("  ");
    expect(types()).toEqual(["app.speech.handoff.skipped"]);
    mocks.synthesize.mockRejectedValueOnce(new Error("Голос Яндекса недоступен."));
    speech.handoff("Сказка уже собирается.");
    await Promise.all(work);
    expect(mocks.synthesize).toHaveBeenCalledTimes(1);
    expect(types()).toContain("app.error");
    expect(types().filter((type) => type === "app.speech.handoff.skipped")).toHaveLength(2);
  });
});

describe("word handover", () => {
  it("is a closing question with nothing unfinished behind it", () => {
    expect(handsOver("Какого он цвета?")).toBe(true);
    expect(handsOver("Он зелёный.")).toBe(false);
    expect(handsOver("Какого он цвета?", " А ещё")).toBe(false);
  });
});
