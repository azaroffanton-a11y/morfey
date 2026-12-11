import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLiveVoice } from "./use-live-voice";

const media = vi.hoisted(() => ({ input: 128, busy: false, speaking: false }));
vi.mock("@/lib/live-speech-player", async (original) => {
  const actual = await original<typeof import("@/lib/live-speech-player")>();
  return {
    ...actual,
    LiveSpeechPlayer: class {
      handedOver = true;
      get busy() { return media.busy; }
      get speaking() { return media.speaking; }
      unlock() {}
      close() {}
      amplitude() { return media.speaking ? 0.02 : 0; }
      receive(event: { type: string }) {
        if (event.type === "app.speech.pending") media.busy = true;
        if (event.type === "app.speech.end") media.busy = false;
      }
    },
  };
});
vi.mock("@/lib/shared-audio", () => ({
  beginAudioCapture: () => () => {},
  acquireAudio: () => ({
    release() {},
    context: {
      resume: async () => {},
      createAnalyser: () => ({
        fftSize: 256,
        getByteTimeDomainData: (samples: Uint8Array) => samples.fill(media.input),
        disconnect() {},
      }),
      createMediaStreamSource: () => ({ connect() {}, disconnect() {} }),
    },
  }),
}));
vi.mock("@/lib/mic-capture", () => ({ captureCaller: async () => () => {} }));

class Socket {
  static OPEN = 1;
  static current: Socket | undefined;
  readyState = 1;
  onmessage: ((message: { data: string }) => void) | undefined;
  constructor() { Socket.current = this; }
  sent: string[] = [];
  onclose: (() => void) | undefined;
  send(data: unknown) {
    if (typeof data === "string") this.sent.push(JSON.parse(data).type);
  }
  close() {}
  emit(type: string) { this.onmessage?.({ data: JSON.stringify({ type }) }); }
}

let frame: FrameRequestCallback | undefined;
let now = 10_000;
function measure() {
  act(() => { frame?.(now); });
}

beforeEach(() => {
  media.input = 128;
  media.busy = false;
  media.speaking = false;
  frame = undefined;
  now = 10_000;
  Socket.current = undefined;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.stubGlobal("WebSocket", Socket);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frame = callback;
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {});
  const track = { enabled: true, addEventListener() {}, stop() {} };
  vi.stubGlobal("navigator", {
    mediaDevices: {
      getUserMedia: async () => ({ getTracks: () => [track], getAudioTracks: () => [track] }),
    },
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

let seen: { type: string; [key: string]: unknown }[] = [];
async function startCall() {
  seen = [];
  const hook = renderHook(() =>
    useLiveVoice({
      startData: async () => ({ token: "test" }),
      onEvent: (event) => void seen.push(event),
    }),
  );
  act(() => hook.result.current.start());
  await waitFor(() => expect(frame).toBeDefined());
  act(() => Socket.current?.emit("app.session.ready"));
  expect(hook.result.current.status).toBe("connected");
  return hook;
}

function finishGreeting() {
  act(() => Socket.current?.emit("app.speech.pending"));
  act(() => Socket.current?.emit("app.speech.end"));
  now += 2_000;
  measure();
}

describe("live voice phase", () => {
  it("keeps listening after a microphone noise peak and subsequent silence", async () => {
    const hook = await startCall();
    finishGreeting();
    expect(hook.result.current.phase).toBe("listening");
    media.input = 140;
    measure();
    expect(hook.result.current.phase).toBe("listening");
    media.input = 128;
    now += 2_000;
    measure();
    expect(hook.result.current.phase).toBe("listening");
    now += 10_000;
    measure();
    expect(hook.result.current.phase).toBe("listening");
    hook.unmount();
  });

  it("still shows thinking for greeting, pending speech and story preparation", async () => {
    const hook = await startCall();
    measure();
    expect(hook.result.current.phase).toBe("thinking");
    finishGreeting();
    act(() => Socket.current?.emit("app.speech.pending"));
    measure();
    expect(hook.result.current.phase).toBe("thinking");
    act(() => Socket.current?.emit("app.speech.end"));
    now += 2_000;
    measure();
    expect(hook.result.current.phase).toBe("listening");
    act(() => Socket.current?.emit("app.story.preparing"));
    measure();
    expect(hook.result.current.phase).toBe("thinking");
    act(() => Socket.current?.emit("app.story.preparing.cancelled"));
    measure();
    expect(hook.result.current.phase).toBe("listening");
    hook.unmount();
  });

  it("keeps speaking through the voice tail, then returns to listening", async () => {
    const hook = await startCall();
    finishGreeting();
    media.speaking = true;
    measure();
    expect(hook.result.current.phase).toBe("speaking");
    media.speaking = false;
    now += 50;
    measure();
    expect(hook.result.current.phase).toBe("speaking");
    now += 2_000;
    measure();
    expect(hook.result.current.phase).toBe("listening");
    hook.unmount();
  });
});

describe("how a call ends", () => {
  const closing = () => seen.find((event) => event.type === "app.closed");
  it("tells the relay a pause apart from a goodbye", async () => {
    const paused = await startCall();
    const first = Socket.current;
    act(() => paused.result.current.pause());
    expect(first?.sent.at(-1)).toBe("session.pause");
    act(() => first?.emit("session.closed"));
    expect(closing()?.["interrupted"]).toBe(true);
    paused.unmount();

    const ended = await startCall();
    const second = Socket.current;
    act(() => ended.result.current.stop());
    expect(second?.sent.at(-1)).toBe("session.close");
    act(() => second?.emit("session.closed"));
    expect(closing()?.["interrupted"]).toBe(false);
    ended.unmount();
  });
  it("reports a link lost in the middle of a talk as an interruption", async () => {
    const hook = await startCall();
    act(() => Socket.current?.onclose?.());
    expect(hook.result.current.status).toBe("closed");
    expect(closing()?.["interrupted"]).toBe(true);
    hook.unmount();
  });
  it("starts again at once while the paused call is still saying goodbye", async () => {
    const hook = await startCall();
    const first = Socket.current;
    act(() => hook.result.current.pause());
    expect(hook.result.current.status).toBe("stopping");
    act(() => hook.result.current.start());
    await waitFor(() => expect(Socket.current).not.toBe(first));
    expect(hook.result.current.status).toBe("connecting");
    hook.unmount();
  });
});
