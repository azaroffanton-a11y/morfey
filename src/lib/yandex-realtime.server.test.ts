import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  connectYandexRealtime,
  directorNote,
  openSocket,
  speakable,
  type RealtimeEvent,
  type RealtimeSocket,
} from "./yandex-realtime.server";
import { SPHERE_LIVE_SPEED } from "./voice-delivery";

let sent: { type: string; [key: string]: unknown }[];
let deliver: (event: object) => void;
const socket = (): RealtimeSocket => ({
  send: (data) => void sent.push(JSON.parse(data)),
  close: () => {},
  addEventListener: ((type: string, handler: (event: { data: unknown }) => void) => {
    if (type === "message") deliver = (event) => handler({ data: JSON.stringify(event) });
  }) as RealtimeSocket["addEventListener"],
});
async function session() {
  const live = await connectYandexRealtime({ instructions: "Ты Морфей." }, async () => socket());
  const events: RealtimeEvent[] = [];
  void (async () => {
    for await (const event of live) events.push(event);
  })();
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
  return { live, events, settle };
}

beforeEach(() => {
  sent = [];
  vi.stubEnv("YANDEX_API_KEY", "key");
  vi.stubEnv("YANDEX_FOLDER_ID", "folder");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("the live dialogue voice", () => {
  it("is Alexander at the slowest live tempo, with the Sphere's instructions", async () => {
    await session();
    expect(sent[0]).toMatchObject({
      type: "session.update",
      session: {
        instructions: "Ты Морфей.",
        audio: { output: { voice: "alexander", speed: SPHERE_LIVE_SPEED } },
      },
    });
  });
  it("gives a director's note as a caller-side line and asks to speak only when told to", async () => {
    const { live } = await session();
    live.direct("Поздоровайся.", true);
    live.direct("Пора предложить сказку.", false);
    const notes = sent.filter((event) => event.type === "conversation.item.create");
    expect(notes).toHaveLength(2);
    expect(notes[0]).toMatchObject({
      item: { role: "user", content: [{ text: directorNote("Поздоровайся.") }] },
    });
    expect(sent.filter((event) => event.type === "response.create")).toHaveLength(1);
  });
  it("reports a caller turn and the reply's text, audio and end", async () => {
    const { events, settle } = await session();
    deliver({ type: "session.updated" });
    deliver({
      type: "conversation.item.input_audio_transcription.completed",
      transcript: " я нашёл жука ",
    });
    deliver({ type: "response.created", response: { id: "r1" } });
    deliver({ type: "response.output_text.delta", delta: "Вот это находка!" });
    deliver({ type: "response.output_audio.delta", delta: "AAAA" });
    deliver({ type: "response.done", response: { status: "completed" } });
    await settle();
    expect(events).toEqual([
      { type: "ready" },
      { type: "caller", text: "я нашёл жука" },
      { type: "reply.started", id: "r1" },
      { type: "reply.text", id: "r1", delta: "Вот это находка!" },
      { type: "reply.audio", id: "r1", data: "AAAA" },
      { type: "reply.done", id: "r1", status: "completed" },
    ]);
  });
  it("cuts a reply that is not speech before any of it is voiced", async () => {
    const { events, settle } = await session();
    deliver({ type: "response.created", response: { id: "r1" } });
    deliver({ type: "response.output_text.delta", delta: "# Проверка\ndef check(text):" });
    deliver({ type: "response.output_audio.delta", delta: "AAAA" });
    deliver({ type: "response.done", response: { status: "cancelled" } });
    await settle();
    expect(sent.some((event) => event.type === "response.cancel")).toBe(true);
    expect(events).toEqual([
      { type: "reply.started", id: "r1" },
      { type: "reply.done", id: "r1", status: "failed" },
    ]);
  });
  it("logs a provider error by its machine labels only, never its text", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { events, settle } = await session();
    deliver({
      type: "error",
      error: { type: "invalid_request_error", code: "response_cancel_not_active", message: "я нашёл жука" },
    });
    deliver({ type: "error", error: { type: "я нашёл жука", message: "private" } });
    await settle();
    expect(log.mock.calls).toEqual([
      [
        "Yandex Realtime reported an error",
        JSON.stringify({ type: "invalid_request_error", code: "response_cancel_not_active" }),
      ],
      ["Yandex Realtime reported an error", "{}"],
    ]);
    expect(events.filter((event) => event.type === "error")).toHaveLength(2);
    log.mockRestore();
  });
  it("treats ordinary Russian speech as speakable", () => {
    expect(speakable("Красный — самый быстрый цвет! А он с пропеллером, да?")).toBe(true);
    expect(speakable("forbidden_patterns = [")).toBe(false);
  });
});

describe("opening the provider connection", () => {
  it("takes the socket the published runtime's fetch upgraded", async () => {
    const upgraded = { ...socket(), accept: vi.fn() };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ status: 101, webSocket: upgraded, body: null })),
    );
    expect(await openSocket("wss://provider.test/v1/realtime", "key")).toBe(upgraded);
    expect(upgraded.accept).toHaveBeenCalledOnce();
  });
  it("falls back to a direct socket where fetch answers without upgrading", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ status: 426, body: null })),
    );
    const opened: { url: string; options: unknown }[] = [];
    class DirectSocket {
      constructor(url: string, options: unknown) {
        opened.push({ url, options });
      }
      addEventListener(type: string, handler: () => void) {
        if (type === "open") queueMicrotask(handler);
      }
    }
    vi.stubGlobal("WebSocket", DirectSocket);
    const result = await openSocket("wss://provider.test/v1/realtime", "key");
    expect(result).toBeInstanceOf(DirectSocket);
    expect(opened).toEqual([
      {
        url: "wss://provider.test/v1/realtime",
        options: { headers: { Authorization: "Api-Key key" } },
      },
    ]);
  });
});
