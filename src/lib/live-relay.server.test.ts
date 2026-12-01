import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bindLiveConnection, type LiveSocket } from "./live-relay.server";
import type { StoryIntent } from "./sphere-story";
import { CHILD_QUIET_NUDGE, OPENING_START_MS } from "./child-conversation";

const mocks = vi.hoisted(() => ({
  assess: vi.fn(),
  authenticate: vi.fn(),
  memory: vi.fn(),
  connect: vi.fn(),
  handoff: vi.fn(),
  interrupt: vi.fn(),
  hold: vi.fn(),
  release: vi.fn(),
  discard: vi.fn(() => ""),
  upsert: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("./parent-chat.server", () => ({ authenticateParentRequest: mocks.authenticate }));
vi.mock("./child-voice.server", () => ({ readVoiceContext: mocks.memory }));
vi.mock("./story-intent.server", () => ({ assessStoryIntent: mocks.assess }));
vi.mock("./knowledge.server", () => ({ captureVoiceKnowledge: vi.fn() }));
vi.mock("./live-speech.server", () => ({
  createLiveSpeechQueue: () => ({
    append: vi.fn(),
    handoff: mocks.handoff,
    interrupt: mocks.interrupt,
    hold: mocks.hold,
    release: mocks.release,
    discardUnvoiced: mocks.discard,
    close: vi.fn(),
  }),
}));
vi.mock("@lovable.dev/ai-gateway", () => ({
  connectLive: mocks.connect,
  streamResponse: vi.fn(),
  GatewayError: class extends Error {},
}));
const chain = {
  select: () => chain,
  eq: () => chain,
  maybeSingle: async () => ({ data: { id: "durable-request", status: "pending" }, error: null }),
  update: () => chain,
  then: (resolve: (value: { error: null }) => void) => resolve({ error: null }),
  upsert: mocks.upsert,
};
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: () => chain } }));

let push: (event: object) => void;
let end: () => void;
let input: (data: unknown) => void;
let events: { type: string; [key: string]: unknown }[];

beforeEach(async () => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  events = [];
  const queue: object[] = [];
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
  mocks.connect.mockResolvedValue({
    send: vi.fn(async () => {}),
    close: vi.fn(async () => {
      end();
    }),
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
  });
  mocks.authenticate.mockResolvedValue({
    userId: "account",
    client: { rpc: mocks.rpc, from: () => chain },
  });
  mocks.rpc.mockResolvedValue({ error: null });
  mocks.upsert.mockResolvedValue({ error: null });
  mocks.memory.mockResolvedValue({
    recentDialogue: [],
    recentTransitions: ["Твоя лодка выдержала волну. Это здорово получилось."],
    recentStories: [],
    voiceNotes: [],
    parentNotes: [],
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
    { liveModel: "openai/gpt-live-1", backendModel: "openai/gpt-5.6-terra" },
    {
      waitUntil: (task) => {
        void task.catch(() => {});
      },
    },
  );
  input(JSON.stringify({ type: "app.start", sdp: "offer", token: "a".repeat(30) }));
  await vi.advanceTimersByTimeAsync(0);
  push({ type: "gateway.session.created", session: { id: "session" } });
  await vi.advanceTimersByTimeAsync(0);
});
afterEach(async () => {
  input(JSON.stringify({ type: "session.close" }));
  end();
  await vi.advanceTimersByTimeAsync(0);
  vi.useRealTimers();
});

function caller(text: string, id: string) {
  push({
    type: "session.input_transcript.delta",
    event_id: id,
    delta: text,
    start_ms: 1000,
    end_ms: 2000,
  });
}
const verdict = (confirmation: string): StoryIntent => ({
  intent: "prepare",
  ripe: false,
  confirmation,
  offerTurns: [],
  handoff: "Сказка уже собирается. Устраивайся поудобнее, я рядом.",
  waiting: ["Я ещё думаю, сказка только просыпается."],
});

describe("single semantic conversation-to-story orchestrator", () => {
  it("starts one durable request without a Live tool call, before bridge speech", async () => {
    mocks.assess.mockResolvedValue(verdict("Начинай, я слушаю"));
    mocks.handoff.mockImplementation(() => {
      expect(events.some((event) => event.type === "app.story.requested")).toBe(true);
    });
    caller("Начинай, я слушаю", "one");
    await vi.advanceTimersByTimeAsync(400);
    expect(mocks.assess).toHaveBeenCalledTimes(1);
    expect(mocks.assess.mock.calls[0]?.[3]).toEqual([
      "Твоя лодка выдержала волну. Это здорово получилось.",
    ]);
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
    expect(events.filter((event) => event.type === "app.story.preparing")).toHaveLength(1);
    expect(events.filter((event) => event.type === "app.story.requested")).toHaveLength(1);
    expect(mocks.handoff).toHaveBeenCalledTimes(1);
    caller("шорох", "late");
    await vi.advanceTimersByTimeAsync(1000);
    expect(mocks.assess).toHaveBeenCalledTimes(1);
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
  });
  it("keeps the reply silent from the caller's first word until the decision", async () => {
    mocks.assess.mockResolvedValue({ ...verdict("Да"), intent: "continue" });
    caller("Ну давай", "turn");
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
      (_lines, _signal, _run, _speech, onIntent: (intent: StoryIntent["intent"]) => void) => {
        onIntent("continue");
        return new Promise<StoryIntent>((done) => {
          finish = done;
        });
      },
    );
    caller("Я строил мост", "turn");
    await vi.advanceTimersByTimeAsync(400);
    // The rest of the answer is still streaming, yet the reply is no longer held.
    expect(mocks.release).toHaveBeenCalledTimes(1);
    finish({ ...verdict("Я строил мост"), intent: "continue" });
    await vi.advanceTimersByTimeAsync(0);
  });
  it("keeps the reply held when the streamed decision is a story", async () => {
    let finish: (value: StoryIntent) => void = () => {};
    mocks.assess.mockImplementationOnce(
      (_lines, _signal, _run, _speech, onIntent: (intent: StoryIntent["intent"]) => void) => {
        onIntent("prepare");
        return new Promise<StoryIntent>((done) => {
          finish = done;
        });
      },
    );
    caller("Расскажи сказку", "turn");
    await vi.advanceTimersByTimeAsync(400);
    expect(mocks.release).not.toHaveBeenCalled();
    finish(verdict("Расскажи сказку"));
    await vi.advanceTimersByTimeAsync(0);
  });
  it("tells the voice model once to offer a story when the talk is ripe", async () => {
    const session = await mocks.connect.mock.results[0]?.value;
    const offers = () =>
      (session.send as ReturnType<typeof vi.fn>).mock.calls.filter(
        ([event]) => event.type === "session.instructions.append",
      ).length;
    const before = offers();
    for (const [index, text] of ["Я строил мост", " из кубиков", " он упал", " потом починил"].entries()) {
      mocks.assess.mockResolvedValueOnce({ ...verdict(""), intent: "continue", ripe: true });
      caller(text, `turn-${index}`);
      await vi.advanceTimersByTimeAsync(400);
      push({
        type: "session.output_transcript.delta",
        event_id: `reply-${index}`,
        delta: "Понятно. А дальше?",
        start_ms: 3000 + index * 3000,
        end_ms: 4000 + index * 3000,
      });
      await vi.advanceTimersByTimeAsync(400);
    }
    // Ripe from the first words, but the talk is given room: one reminder, at the fourth
    // turn, and it reaches the voice model only after that turn's reply has settled.
    expect(offers() - before).toBe(0);
    await vi.advanceTimersByTimeAsync(1200);
    expect(offers() - before).toBe(1);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("does not start music or write a request for an ordinary yes", async () => {
    mocks.assess.mockResolvedValue({ ...verdict("Да"), intent: "continue" });
    caller("Да", "yes");
    await vi.advanceTimersByTimeAsync(400);
    expect(mocks.upsert).not.toHaveBeenCalled();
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
    caller("Давай", "first");
    await vi.advanceTimersByTimeAsync(400);
    caller(" Не хочу", "correction");
    await vi.advanceTimersByTimeAsync(0);
    resolve(verdict("Давай"));
    await vi.advanceTimersByTimeAsync(400);
    expect(mocks.upsert).not.toHaveBeenCalled();
    expect(mocks.assess).toHaveBeenCalledTimes(2);
  });
  it("carries on when the child stays silent after the Sphere spoke, twice at most", async () => {
    const session = await mocks.connect.mock.results[0]?.value;
    const nudges = () =>
      session.send.mock.calls.filter(
        ([event]: [{ content?: string }]) => event.content === CHILD_QUIET_NUDGE,
      ).length;
    const quiet = async () => {
      input(JSON.stringify({ type: "app.caller.quiet" }));
      await vi.advanceTimersByTimeAsync(0);
    };
    input(JSON.stringify({ type: "app.ready" }));
    await vi.advanceTimersByTimeAsync(0);
    await quiet();
    expect(nudges()).toBe(0);
    push({
      type: "session.output_transcript.delta",
      event_id: "reply",
      delta: "Мне приятно это слышать.",
      start_ms: 3000,
      end_ms: 4000,
    });
    await vi.advanceTimersByTimeAsync(0);
    await quiet();
    await quiet();
    await quiet();
    expect(nudges()).toBe(2);
  });
  it("never automatically repeats an unknown model outcome", async () => {
    mocks.assess.mockRejectedValue(new Error("Unknown outcome"));
    caller("Расскажи сказку", "request");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(mocks.assess).toHaveBeenCalledTimes(1);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});

describe("the opening is spoken once", () => {
  const sent = async (type: string) => {
    const session = await mocks.connect.mock.results[0]?.value;
    return (session.send as ReturnType<typeof vi.fn>).mock.calls
      .map(([event]) => event as { type: string; event_id: string })
      .filter((event) => event.type === type);
  };
  const acceptOpening = async () => {
    input(JSON.stringify({ type: "app.ready" }));
    await vi.advanceTimersByTimeAsync(0);
    const [command] = await sent("session.instructions.append");
    push({ type: "session.instructions.appended", client_event_id: command?.event_id });
    await vi.advanceTimersByTimeAsync(0);
  };
  it("does not ask the voice model to speak again once the greeting is heard", async () => {
    await acceptOpening();
    expect(await sent("session.commentary.append")).toHaveLength(0);
    push({
      type: "session.output_transcript.delta",
      event_id: "greeting",
      delta: "Привет!",
      start_ms: 0,
      end_ms: 600,
    });
    await vi.advanceTimersByTimeAsync(OPENING_START_MS * 2);
    expect(await sent("session.commentary.append")).toHaveLength(0);
    expect(events.some((event) => event.type === "app.greeting.accepted")).toBe(true);
  });
  it("asks it to speak when the accepted opening stays silent", async () => {
    await acceptOpening();
    await vi.advanceTimersByTimeAsync(OPENING_START_MS - 1);
    expect(await sent("session.commentary.append")).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(await sent("session.commentary.append")).toHaveLength(1);
  });
});
