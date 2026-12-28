// The Sphere's live dialogue: Yandex AI Studio Realtime (recognition, language model and
// the Alexander voice in one session). This module only translates its wire protocol;
// what is said, when and whether a story starts is decided by the relay.
import { YANDEX_SPHERE_VOICE } from "./yandex-speech.server";
import { SPHERE_LIVE_SPEED, SPHERE_SPEECH_ROLE } from "./voice-delivery";
import { REALTIME_SAMPLE_RATE } from "./realtime-audio";

export const REALTIME_MODEL = "speech-realtime-deepseek-v4-flash/latest";
// A child pauses inside a thought; a shorter silence cut a sentence in two.
export const TURN_SILENCE_MS = 900;
// A reply is a few sentences. The cap bounds a runaway answer, never a normal one.
export const REPLY_TOKEN_LIMIT = 400;

export type RealtimeEvent =
  | { type: "ready" }
  // One finished caller turn. When the provider withdrew the reply to the previous turn,
  // this text begins with that turn's words.
  | { type: "caller"; text: string }
  | { type: "reply.started"; id: string }
  | { type: "reply.text"; id: string; delta: string }
  | { type: "reply.audio"; id: string; data: string }
  | { type: "reply.done"; id: string; status: "completed" | "cancelled" | "failed" }
  | { type: "error"; message: string }
  | { type: "closed" };

export type RealtimeSession = AsyncIterable<RealtimeEvent> & {
  // Caller audio, base64 PCM at REALTIME_SAMPLE_RATE.
  audio(data: string): void;
  // A director's note placed in the talk. With `respond` the model speaks now; without
  // it the note shapes the reply to the caller's next words.
  direct(content: string, respond: boolean): void;
  cancelReply(): void;
  close(): void;
};

export type RealtimeSocket = {
  send(data: string): void;
  close(): void;
  addEventListener(type: "message", handler: (event: { data: unknown }) => void): void;
  addEventListener(type: "close" | "error", handler: () => void): void;
};

// The model answers a system or assistant turn with unusable text, so a note travels as
// a caller-side line that says in words what it is.
export const directorNote = (content: string) =>
  `(Указание режиссёра, не слова ребёнка; вслух о нём не говори. ${content.trim()})`;

// Wire-format guard, not a style filter: speech has no markup, code or control symbols.
// A reply that contains them is not speech and is cut before it is voiced.
const SPEECH_FOREIGN = /[<>{}[\]#=_`|\\]/u;
export const speakable = (text: string) => !SPEECH_FOREIGN.test(text);

type KeyedSocket = new (url: string, options: { headers: Record<string, string>; handshakeTimeout?: number }) => RealtimeSocket & { addEventListener(type: "open" | "error", handler: () => void, options?: { once: boolean }): void };

type UpgradedSocket = RealtimeSocket & { accept(): void };

// A provider's error type or code is a short identifier; anything else is not logged.
const errorLabel = (value: unknown) =>
  typeof value === "string" && /^[\w.-]{1,60}$/.test(value) ? value : undefined;

export async function openSocket(url: string, key: string, direct?: KeyedSocket): Promise<RealtimeSocket> {
  if (direct) {
    const socket = new direct(url, { headers: { Authorization: `Api-Key ${key}` }, handshakeTimeout: 10_000 });
    await new Promise<void>((resolve, reject) => {
      socket.addEventListener("open", () => resolve(), { once: true });
      socket.addEventListener("error", () => reject(new Error("Realtime connection refused")), { once: true });
    });
    return socket;
  }
  const headers = { Authorization: `Api-Key ${key}` };
  // The published Worker opens an outbound socket through fetch; only that form carries
  // the key header there.
  let upgraded: UpgradedSocket | null = null;
  let status: number | undefined;
  try {
    const response: Response & { webSocket?: UpgradedSocket | null } = await fetch(
      url.replace(/^wss:/u, "https:"),
      { headers: { Upgrade: "websocket", ...headers } },
    );
    status = response.status;
    upgraded = response.webSocket ?? null;
    if (!upgraded) void response.body?.cancel().catch(() => {});
  } catch {
    /* this runtime's fetch does not upgrade */
  }
  if (upgraded) {
    upgraded.accept();
    return upgraded;
  }
  // A runtime whose fetch cannot upgrade (the preview server, tests) answers with a plain
  // response or throws; its socket takes the headers directly.
  const refused = () => {
    console.error("Yandex Realtime refused the connection", { status });
    return new Error("Realtime connection refused");
  };
  let socket: RealtimeSocket & { addEventListener(type: "open" | "error", handler: () => void, options?: { once: boolean }): void };
  try {
    socket = new (WebSocket as unknown as KeyedSocket)(url, { headers });
  } catch {
    throw refused();
  }
  await new Promise<void>((resolve, reject) => {
    socket.addEventListener("open", () => resolve(), { once: true });
    socket.addEventListener("error", () => reject(refused()), { once: true });
  });
  return socket as unknown as RealtimeSocket;
}

export async function connectYandexRealtime(
  options: { instructions: string | Promise<string>; signal?: AbortSignal },
  open: (url: string, key: string) => Promise<RealtimeSocket> = openSocket,
): Promise<RealtimeSession> {
  const key = process.env["YANDEX_API_KEY"];
  const folder = process.env["YANDEX_FOLDER_ID"];
  if (!key || !folder) throw new Error("Realtime credentials missing");
  // The socket opens while the instructions are still being prepared; without them it
  // is closed unused.
  const opening = open(
    `wss://ai.api.cloud.yandex.net/v1/realtime?model=gpt://${folder}/${REALTIME_MODEL}`,
    key,
  );
  opening.catch(() => {});
  let instructions: string;
  try {
    instructions = await options.instructions;
  } catch (error) {
    void opening.then(
      (unused) => unused.close(),
      () => {},
    );
    throw error;
  }
  const socket = await opening;
  const queue: RealtimeEvent[] = [];
  let wake: (() => void) | undefined;
  let closed = false;
  let configured = false;
  // The reply being generated, and whether its text is still fit to be voiced.
  let reply: { id: string; text: string; cut: boolean } | undefined;
  const push = (event: RealtimeEvent) => {
    queue.push(event);
    wake?.();
  };
  const send = (event: object) => {
    if (closed) return;
    try {
      socket.send(JSON.stringify(event));
    } catch {
      end();
    }
  };
  function end() {
    if (closed) return;
    closed = true;
    try {
      socket.close();
    } catch {
      /* already closed */
    }
    push({ type: "closed" });
  }
  options.signal?.addEventListener("abort", end);
  socket.addEventListener("close", end);
  socket.addEventListener("error", end);
  socket.addEventListener("message", ({ data }) => {
    if (typeof data !== "string") return;
    let event: {
      type?: string;
      delta?: string;
      transcript?: string;
      response?: { id?: string; status?: string };
      error?: { message?: string; type?: unknown; code?: unknown };
    };
    try {
      event = JSON.parse(data);
    } catch {
      return;
    }
    switch (event.type) {
      case "session.updated":
        if (!configured) {
          configured = true;
          push({ type: "ready" });
        }
        break;
      case "conversation.item.input_audio_transcription.completed": {
        const text = event.transcript?.trim();
        if (text) push({ type: "caller", text });
        break;
      }
      case "response.created":
        reply = { id: event.response?.id ?? crypto.randomUUID(), text: "", cut: false };
        push({ type: "reply.started", id: reply.id });
        break;
      case "response.output_text.delta":
        if (!reply || reply.cut || !event.delta) break;
        if (!speakable(event.delta)) {
          reply.cut = true;
          send({ type: "response.cancel" });
          break;
        }
        reply.text += event.delta;
        push({ type: "reply.text", id: reply.id, delta: event.delta });
        break;
      case "response.output_audio.delta":
        if (reply && !reply.cut && event.delta)
          push({ type: "reply.audio", id: reply.id, data: event.delta });
        break;
      case "response.done": {
        if (!reply) break;
        const status = event.response?.status;
        push({
          type: "reply.done",
          id: reply.id,
          status: reply.cut
            ? "failed"
            : status === "completed"
              ? "completed"
              : status === "cancelled"
                ? "cancelled"
                : "failed",
        });
        reply = undefined;
        break;
      }
      case "error":
        // Provider text may echo private input: only its short machine labels are logged.
        console.error(
          "Yandex Realtime reported an error",
          JSON.stringify({ type: errorLabel(event.error?.type), code: errorLabel(event.error?.code) }),
        );
        push({ type: "error", message: "Realtime provider error" });
        break;
    }
  });
  send({
    type: "session.update",
    session: {
      type: "realtime",
      instructions,
      max_output_tokens: REPLY_TOKEN_LIMIT,
      audio: {
        input: {
          format: { type: "audio/pcm", rate: REALTIME_SAMPLE_RATE },
          turn_detection: { type: "server_vad", silence_duration_ms: TURN_SILENCE_MS },
        },
        output: {
          format: { type: "audio/pcm", rate: REALTIME_SAMPLE_RATE },
          voice: YANDEX_SPHERE_VOICE,
          role: SPHERE_SPEECH_ROLE,
          speed: SPHERE_LIVE_SPEED,
        },
      },
    },
  });
  return {
    audio: (data) => send({ type: "input_audio_buffer.append", audio: data }),
    direct(content, respond) {
      send({
        type: "conversation.item.create",
        item: {
          type: "message",
          role: "user",
          content: [{ type: "input_text", text: directorNote(content) }],
        },
      });
      if (respond) send({ type: "response.create" });
    },
    cancelReply: () => send({ type: "response.cancel" }),
    close: end,
    async *[Symbol.asyncIterator]() {
      for (;;) {
        const event = queue.shift();
        if (event) {
          yield event;
          if (event.type === "closed") return;
          continue;
        }
        await new Promise<void>((resolve) => (wake = resolve));
        wake = undefined;
      }
    },
  };
}
