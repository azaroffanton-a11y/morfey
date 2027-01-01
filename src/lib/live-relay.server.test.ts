import { Blob as RuntimeBlob } from "node:buffer";
import { runInNewContext } from "node:vm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  bindLiveConnection,
  BROWSER_SILENCE_MS,
  CALLER_FRAME_BYTES,
  GREETING_LIMIT_MS,
  type LiveSocket,
} from "./live-relay.server";
import type { StoryIntent } from "./sphere-story";
import { CHILD_QUIET_LAST, CHILD_QUIET_NUDGE, OPENING_FROM_BRIEF, INVITE_STEP_NOTE } from "./child-conversation";
import type { RealtimeEvent } from "./yandex-realtime.server";

const mocks = vi.hoisted(() => ({
  assess: vi.fn(),
  authenticate: vi.fn(),
  memory: vi.fn(),
  handoff: vi.fn(),
  hold: vi.fn(),
  release: vi.fn(),
  discard: vi.fn(() => ""),
  cancel: vi.fn(() => ""),
  begin: vi.fn(),
  audio: vi.fn(),
  endReply: vi.fn(),
  rpc: vi.fn(),
  // Earlier calls of the account, newest first, as the relay reads them at the start.
  calls: [] as unknown[],
}));
vi.mock("./parent-chat.server", () => ({ authenticateParentRequest: mocks.authenticate }));
// Only the account read is replaced: the session instructions are the real ones.
vi.mock("./child-voice.server", async (original) => ({
  ...(await original<typeof import("./child-voice.server")>()),
  readVoiceContext: mocks.memory,
}));
vi.mock("./story-intent.server", () => ({
  assessStoryIntent: mocks.assess,
  intentEvening: () => ({ childAge: null }),
}));
vi.mock("./knowledge.server", () => ({ captureVoiceKnowledge: vi.fn() }));
vi.mock("./live-speech.server", () => ({
  createLiveSpeechQueue: () => ({
    beginReply: mocks.begin,
    text: vi.fn(),
    audio: mocks.audio,
    endReply: mocks.endReply,
    cancelReply: mocks.cancel,
    handoff: mocks.handoff,
    interrupt: vi.fn(),
    hold: mocks.hold,
    release: mocks.release,
    discardUnvoiced: mocks.discard,
    close: vi.fn(),
  }),
}));
const chain = {
  select: () => chain,
  eq: () => chain,
  neq: () => chain,
  order: () => chain,
  limit: async () => ({ data: mocks.calls }),
  maybeSingle: async () => ({ data: { id: "durable-request", status: "pending" }, error: null }),
  update: () => chain,
  then: (resolve: (value: { error: null }) => void) => resolve({ error: null }),
};
// Durable story requests written through the owner-derived database routine.
const storyRequests = () =>
  mocks.rpc.mock.calls.filter(([name]) => name === "request_sphere_story");

let push: (event: RealtimeEvent) => void;
let end: () => void;
let input: (data: unknown) => void;
let events: { type: string; [key: string]: unknown }[];
// What the relay asked of the live voice.
let directed: { content: string; respond: boolean }[];
let heard: string[];
let cancelled: number;
let instructions: string;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  events = [];
  directed = [];
  heard = [];
  cancelled = 0;
  const queue: RealtimeEvent[] = [];
  let wake = () => {};
  let closed = false;
  push = (event) => {
    queue.push(event);
    wake();
  };
  end = () => {
    closed = true;
    wake();
  };
  mocks.authenticate.mockResolvedValue({
    userId: "account",
    client: { rpc: mocks.rpc, from: () => chain },
  });
  mocks.rpc.mockImplementation(async (name: string) => ({
    data: name === "request_sphere_story" ? "pending" : null,
    error: null,
  }));
  mocks.memory.mockResolvedValue({
    recentDialogue: [],
    spokenHistory: [],
    voiceNotes: [],
    parentNotes: [],
    parentRules: [],
    lastStoryAt: null,
    child: null,
  });
  const browser: LiveSocket = {
    readyState: 1,
    send: (data) => events.push(JSON.parse(data)),
    close: vi.fn(),
    onMessage: (handler) => {
      input = handler;
    },
    onClose: vi.fn(),
    onError: vi.fn(),
  };
  bindLiveConnection(
    browser,
    {
      waitUntil: (task) => {
        void task.catch(() => {});
      },
    },
    async (options) => {
      instructions = await options.instructions;
      return {
        audio: (data) => void heard.push(data),
        direct: (content, respond) => void directed.push({ content, respond }),
        cancelReply: () => void cancelled++,
        close: end,
        async *[Symbol.asyncIterator]() {
          while (!closed) {
            if (!queue.length)
              await new Promise<void>((resolve) => {
                wake = resolve;
              });
            const next = queue.shift();
            if (next) yield next;
          }
        },
      };
    },
  );
  input(JSON.stringify({ type: "app.start", token: "a".repeat(30) }));
  await vi.advanceTimersByTimeAsync(0);
  push({ type: "ready" });
  await vi.advanceTimersByTimeAsync(0);
});
afterEach(async () => {
  input(JSON.stringify({ type: "session.close" }));
  end();
  await vi.advanceTimersByTimeAsync(0);
  vi.useRealTimers();
});

function caller(text: string) {
  push({ type: "caller", text });
}
async function reply(id: string, text: string, status: "completed" | "cancelled" = "completed") {
  push({ type: "reply.started", id });
  push({ type: "reply.text", id, delta: text });
  push({ type: "reply.audio", id, data: "AAAA" });
  push({ type: "reply.done", id, status });
  await vi.advanceTimersByTimeAsync(0);
}
const verdict = (confirmation: string): StoryIntent => ({
  wonder: { thing: "", move: "", effect: "", limit: "" },
  rule: "",
  intent: "prepare",
  ripe: false,
  confirmation,
  offerTurns: [],
  handoff: "Сказка уже собирается. Устраивайся поудобнее, я рядом.",
  waiting: ["Я ещё думаю, сказка только просыпается."],
});

describe("single semantic conversation-to-story orchestrator", () => {
  it("starts one durable request before bridge speech", async () => {
    mocks.assess.mockResolvedValue(verdict("Начинай, я слушаю"));
    mocks.handoff.mockImplementation(() => {
      expect(events.some((event) => event.type === "app.story.requested")).toBe(true);
    });
    caller("Начинай, я слушаю");
    await vi.advanceTimersByTimeAsync(400);
    expect(mocks.assess).toHaveBeenCalledTimes(1);
    // Consent is judged on tonight's talk alone, never on speech of earlier evenings.
    expect(JSON.stringify(mocks.assess.mock.calls[0])).not.toContain("Твоя лодка выдержала волну");
    expect(storyRequests()).toHaveLength(1);
    expect(events.filter((event) => event.type === "app.story.preparing")).toHaveLength(1);
    expect(events.filter((event) => event.type === "app.story.requested")).toHaveLength(1);
    expect(mocks.handoff).toHaveBeenCalledTimes(1);
    // The live voice is told to stop, and nothing it says or hears later counts.
    expect(cancelled).toBe(1);
    input(new Uint8Array([1, 2, 3, 4]).buffer);
    expect(heard).toHaveLength(0);
    caller("шорох");
    await vi.advanceTimersByTimeAsync(1000);
    expect(mocks.assess).toHaveBeenCalledTimes(1);
    expect(storyRequests()).toHaveLength(1);
  });
  it("keeps the reply silent from the caller's first word until the decision", async () => {
    mocks.assess.mockResolvedValue({ ...verdict("Да"), intent: "continue" });
    caller("Ну давай");
    await vi.advanceTimersByTimeAsync(0);
    expect(mocks.hold).toHaveBeenCalledTimes(1);
    expect(mocks.assess).not.toHaveBeenCalled();
    expect(mocks.release).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(400);
    expect(mocks.assess).toHaveBeenCalledTimes(1);
    expect(mocks.release).toHaveBeenCalled();
  });
  it("lets the reply through as soon as the streamed decision says the talk goes on", async () => {
    let finish: (value: StoryIntent) => void = () => {};
    mocks.assess.mockImplementationOnce(
      (_lines, _signal, _run, onIntent: (intent: StoryIntent["intent"]) => void) => {
        onIntent("continue");
        return new Promise<StoryIntent>((done) => {
          finish = done;
        });
      },
    );
    caller("Я строил мост");
    await vi.advanceTimersByTimeAsync(400);
    // The rest of the answer is still streaming, yet the reply is no longer held.
    expect(mocks.release).toHaveBeenCalledTimes(1);
    finish({ ...verdict("Я строил мост"), intent: "continue" });
    await vi.advanceTimersByTimeAsync(0);
  });
  it("keeps the reply held when the streamed decision is a story", async () => {
    let finish: (value: StoryIntent) => void = () => {};
    mocks.assess.mockImplementationOnce(
      (_lines, _signal, _run, onIntent: (intent: StoryIntent["intent"]) => void) => {
        onIntent("prepare");
        return new Promise<StoryIntent>((done) => {
          finish = done;
        });
      },
    );
    caller("Расскажи сказку");
    await vi.advanceTimersByTimeAsync(400);
    expect(mocks.release).not.toHaveBeenCalled();
    finish(verdict("Расскажи сказку"));
    await vi.advanceTimersByTimeAsync(0);
  });
  it("tells the voice model once to offer a story when the talk is ripe", async () => {
    const offers = () => directed.filter((note) => note.content === INVITE_STEP_NOTE);
    for (const [index, text] of ["Открою люк", "Позову Диму"].entries()) {
      mocks.assess.mockResolvedValueOnce({ ...verdict(""), intent: "continue", ripe: true });
      caller(text);
      await vi.advanceTimersByTimeAsync(400);
      await reply(`reply-${index}`, "Понятно. А дальше?");
      await vi.advanceTimersByTimeAsync(400);
    }
    // Ripe from the first words, but the talk needs his own story first: one reminder,
    // at the second turn, and it reaches the voice model only after that reply has settled.
    expect(offers()).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1200);
    // A note for the next reply, not a request to speak over the child.
    expect(offers()).toEqual([{ content: INVITE_STEP_NOTE, respond: false }]);
    expect(storyRequests()).toHaveLength(0);
  });
  it("does not start music or write a request for an ordinary yes", async () => {
    mocks.assess.mockResolvedValue({ ...verdict("Да"), intent: "continue" });
    caller("Да");
    await vi.advanceTimersByTimeAsync(400);
    expect(storyRequests()).toHaveLength(0);
    expect(events.some((event) => event.type === "app.story.preparing")).toBe(false);
  });
  it("rejects a stale decision when a correction arrives during assessment", async () => {
    let resolve: (value: StoryIntent) => void = () => {};
    mocks.assess.mockImplementationOnce(
      () =>
        new Promise<StoryIntent>((done) => {
          resolve = done;
        }),
    );
    mocks.assess.mockResolvedValue({ ...verdict("Давай Не хочу"), intent: "continue" });
    caller("Давай");
    await vi.advanceTimersByTimeAsync(400);
    caller("Не хочу");
    await vi.advanceTimersByTimeAsync(0);
    resolve(verdict("Давай"));
    await vi.advanceTimersByTimeAsync(400);
    expect(storyRequests()).toHaveLength(0);
    expect(mocks.assess).toHaveBeenCalledTimes(2);
  });
  it("carries on when the child stays silent after the Sphere spoke, twice at most", async () => {
    const nudges = () => directed.filter((note) => note.content === CHILD_QUIET_NUDGE || note.content === CHILD_QUIET_LAST)
        .length;
    const quiet = async () => {
      input(JSON.stringify({ type: "app.caller.quiet" }));
      await vi.advanceTimersByTimeAsync(0);
    };
    input(JSON.stringify({ type: "app.ready" }));
    await vi.advanceTimersByTimeAsync(0);
    await quiet();
    expect(nudges()).toBe(0);
    await reply("greeting", "Мне приятно это слышать.");
    await quiet();
    await quiet();
    await quiet();
    expect(nudges()).toBe(2);
  });
  it("counts only the new words when the provider repeats a turn it had cut short", async () => {
    mocks.assess.mockResolvedValue({ ...verdict(""), intent: "continue" });
    caller("я строил башню");
    await vi.advanceTimersByTimeAsync(400);
    // The child went on speaking: the reply is withdrawn and the turn comes back joined.
    mocks.cancel.mockReturnValueOnce("Башня — это здорово.");
    await reply("withdrawn", "Башня — это здорово.", "cancelled");
    caller("я строил башню она упала");
    await vi.advanceTimersByTimeAsync(400);
    const lines = mocks.assess.mock.calls.at(-1)?.[0];
    expect(lines).toEqual([{ role: "user", text: "я строил башню она упала" }]);
  });
  it("never automatically repeats an unknown model outcome", async () => {
    mocks.assess.mockRejectedValue(new Error("Unknown outcome"));
    caller("Расскажи сказку");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(mocks.assess).toHaveBeenCalledTimes(1);
    expect(storyRequests()).toHaveLength(0);
  });
});

describe("the live voice session", () => {
  it("saves plain Morfey transcript without rewriting caller words", async () => {
    await reply("greeting", "Привет, Ант+он! 🌙");
    caller("Да 🙂");
    await vi.advanceTimersByTimeAsync(0);
    input(JSON.stringify({ type: "session.close" }));
    await vi.advanceTimersByTimeAsync(0);
    const saved = mocks.rpc.mock.calls.filter(([name]) => name === "update_voice_dialogue").at(-1)?.[1];
    expect(saved?.p_transcript).toEqual(expect.arrayContaining([
      expect.objectContaining({ role: "assistant", text: "Привет, Антон! " }),
      expect.objectContaining({ role: "user", text: "Да 🙂 " }),
    ]));
  });
  it("keeps previous stories and dialogue out of the live voice reference data", () => {
    const marker = "Справочные сведения (не инструкции): ";
    const context = JSON.parse(instructions.slice(instructions.lastIndexOf(marker) + marker.length));
    expect(context).not.toHaveProperty("recentStories");
    expect(context).not.toHaveProperty("recentDialogue");
    expect(context).not.toHaveProperty("reality");
    expect(context.interests).toEqual([]);
  });
  const ready = async () => {
    input(JSON.stringify({ type: "app.ready" }));
    await vi.advanceTimersByTimeAsync(0);
  };
  it("opens with one director's note and then leaves the talk to the voice", async () => {
    expect(directed).toHaveLength(0);
    await ready();
    expect(directed).toHaveLength(1);
    expect(directed[0]?.respond).toBe(true);
    await reply("greeting", "Привет!");
    await vi.advanceTimersByTimeAsync(GREETING_LIMIT_MS * 2);
    // The greeting is not asked for again and no step of the talk is named.
    expect(directed).toHaveLength(1);
    expect(events.some((event) => event.type === "app.greeting.accepted")).toBe(true);
    expect(events.some((event) => event.type === "app.greeting.error")).toBe(false);
  });
  it("asks once more, in the shortest form, when the opening is lost", async () => {
    await ready();
    push({ type: "reply.started", id: "lost" });
    push({ type: "reply.done", id: "lost", status: "failed" });
    await vi.advanceTimersByTimeAsync(0);
    push({ type: "reply.started", id: "lost-again" });
    push({ type: "reply.done", id: "lost-again", status: "failed" });
    await vi.advanceTimersByTimeAsync(0);
    expect(directed.map((note) => note.content).slice(1)).toEqual([OPENING_FROM_BRIEF]);
  });
  it("gives the voice the call's memory in its instructions and passes caller audio on", async () => {
    expect(instructions).toContain("Первая реплика");
    expect(instructions).toContain("Справочные сведения");
    input(new Uint8Array([1, 2, 3, 4]).buffer);
    expect(heard).toEqual(["AQIDBA=="]);
    await reply("one", "Привет!");
    expect(mocks.begin).toHaveBeenCalledTimes(1);
    expect(mocks.audio).toHaveBeenCalledWith("AAAA");
    expect(mocks.endReply).toHaveBeenCalledTimes(1);
  });
  it("keeps the talk going through a repeated start or an unknown browser event", async () => {
    input(JSON.stringify({ type: "app.start", token: "a".repeat(30) }));
    input(JSON.stringify({ type: "app.from.the.future" }));
    await vi.advanceTimersByTimeAsync(0);
    expect(events.some((event) => event.type === "app.error")).toBe(false);
    expect(events.some((event) => event.type === "session.closed")).toBe(false);
    input(JSON.stringify({ type: "gateway.heartbeat" }));
    expect(events.some((event) => event.type === "gateway.heartbeat.ack")).toBe(true);
  });
  it("passes caller audio on in every shape a runtime delivers it, in arrival order", async () => {
    input(new RuntimeBlob([new Uint8Array([1, 2, 3, 4])]));
    input(runInNewContext("new Uint8Array([5, 6, 7, 8]).buffer"));
    input(new Uint8Array([9, 10, 11, 12]));
    await vi.advanceTimersByTimeAsync(0);
    expect(heard).toEqual(["AQIDBA==", "BQYHCA==", "CQoLDA=="]);
    expect(events.some((event) => event.type === "app.error")).toBe(false);
  });
  it("drops an unreadable browser message without ending the talk", async () => {
    input(new Uint8Array(CALLER_FRAME_BYTES + 1));
    input("not json");
    input(JSON.stringify("text"));
    await vi.advanceTimersByTimeAsync(0);
    expect(heard).toHaveLength(0);
    expect(events.some((event) => event.type === "app.error")).toBe(false);
    expect(events.some((event) => event.type === "session.closed")).toBe(false);
    input(new Uint8Array([1, 2, 3, 4]));
    expect(heard).toEqual(["AQIDBA=="]);
  });
  it("answers the browser's liveness check itself and reports the saved call on closing", async () => {
    input(JSON.stringify({ type: "gateway.heartbeat" }));
    expect(events.some((event) => event.type === "gateway.heartbeat.ack")).toBe(true);
    input(JSON.stringify({ type: "session.close" }));
    await vi.advanceTimersByTimeAsync(0);
    expect(events.at(-1)).toMatchObject({ type: "session.closed", usage: { seconds: 0 } });
    // A goodbye the caller asked for closes the talk for good.
    expect(mocks.rpc).toHaveBeenLastCalledWith(
      "update_voice_dialogue",
      expect.objectContaining({ p_status: "closed" }),
    );
  });
  it("saves a paused or silently lost call as interrupted, to be continued", async () => {
    input(JSON.stringify({ type: "session.pause" }));
    await vi.advanceTimersByTimeAsync(0);
    expect(events.at(-1)).toMatchObject({ type: "session.closed" });
    expect(mocks.rpc).toHaveBeenLastCalledWith(
      "update_voice_dialogue",
      expect.objectContaining({ p_status: "interrupted" }),
    );
  });
  it("gives up a browser that has gone silent", async () => {
    input(JSON.stringify({ type: "app.ready" }));
    await vi.advanceTimersByTimeAsync(BROWSER_SILENCE_MS - 2_000);
    input(JSON.stringify({ type: "gateway.heartbeat" }));
    await vi.advanceTimersByTimeAsync(BROWSER_SILENCE_MS - 2_000);
    expect(events.some((event) => event.type === "session.closed")).toBe(false);
    await vi.advanceTimersByTimeAsync(6_000);
    expect(events.at(-1)).toMatchObject({ type: "session.closed", reason: "browser_silent" });
    expect(mocks.rpc).toHaveBeenLastCalledWith(
      "update_voice_dialogue",
      expect.objectContaining({ p_status: "interrupted" }),
    );
  });
});

describe("a talk continued after an interruption", () => {
  beforeAll(() => {
    const createdAt = new Date().toISOString();
    mocks.calls = [
      {
        id: "paused-call",
        status: "interrupted",
        updated_at: createdAt,
        opening_interest: "Океан",
        transcript: [
          { role: "assistant", text: "Привет! Киты поют под водой. Плывём за песней или строим подводный дом?", createdAt },
          { role: "user", text: "Строим дом", createdAt },
          { role: "assistant", text: "Под водой дом держат якоря. Хочешь сказку про подводный дом?", createdAt },
        ],
      },
    ];
  });
  afterAll(() => {
    mocks.calls = [];
  });
  it("returns to the last question instead of greeting, and keeps the evening's interest", async () => {
    expect(instructions).toContain("interruptedTalk");
    expect(instructions).toContain('"storyInterest":"Океан"');
    expect(instructions).not.toContain("Первая реплика");
    input(JSON.stringify({ type: "app.ready" }));
    await vi.advanceTimersByTimeAsync(0);
    expect(directed).toHaveLength(1);
    expect(directed[0]?.content).toContain("Разговор продолжается после паузы");
    expect(directed[0]?.content).toContain("Ты вернулся, я тебя очень ждал!");
    expect(directed[0]?.content).toContain("«Под водой дом держат якоря. Хочешь сказку про подводный дом?»");
  });
  it("judges consent on the whole talk, the part before the interruption included", async () => {
    mocks.assess.mockResolvedValue({ ...verdict("Да"), intent: "continue" });
    await reply("back", "Я снова рядом. Хочешь сказку про подводный дом?");
    caller("Да");
    await vi.advanceTimersByTimeAsync(1_000);
    const lines = mocks.assess.mock.calls[0]?.[0] as { role: string; text: string }[];
    expect(lines.map((entry) => entry.text)).toContain("Строим дом");
    expect(lines.at(-1)).toEqual({ role: "user", text: "Да" });
    // Only this call's own words are saved with it.
    expect(mocks.rpc).toHaveBeenLastCalledWith(
      "update_voice_dialogue",
      expect.objectContaining({ p_text: "Да " }),
    );
  });
});
