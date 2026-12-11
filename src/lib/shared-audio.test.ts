import { afterEach, describe, expect, it, vi } from "vitest";
import {
  acquireAudio,
  AUDIO_INTERRUPTION_MS,
  audioIsCurrent,
  beginAudioCapture,
  onAudioInterrupted,
  resetAudio,
  type AudioLease,
} from "./shared-audio";
import { AudioBusMock } from "@/test/audio-bus-mock";
import { LiveSpeechPlayer } from "./live-speech-player";
import { ThinkingSpeechPlayer } from "./thinking-speech";

const leases: AudioLease[] = [];
const captureReleases: (() => void)[] = [];
afterEach(() => {
  captureReleases.splice(0).forEach((release) => release());
  leases.splice(0).forEach((lease) => lease.release());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function setup() {
  const contexts: Context[] = [];
  class Context extends AudioBusMock {
    state = "running";
    destination = {};
    resume = vi.fn(async () => {});
    close = vi.fn(async () => {
      this.state = "closed";
    });
    listeners: (() => void)[] = [];
    addEventListener(_type: string, listener: () => void) {
      this.listeners.push(listener);
    }
    change(state: string) {
      this.state = state;
      this.listeners.forEach((listener) => listener());
    }
    constructor() {
      super();
      contexts.push(this);
    }
    createAnalyser() {
      return { connect: vi.fn(), disconnect: vi.fn(), getByteTimeDomainData: vi.fn() };
    }
    decodeAudioData = vi.fn(async () => ({ duration: 4 }));
  }
  vi.stubGlobal("AudioContext", Context);
  return contexts;
}
function acquire() {
  const lease = acquireAudio();
  leases.push(lease);
  return lease;
}

describe("one speech clock from dialogue to story", () => {
  it("shares the same context and speech processing while keeping music separate", () => {
    const contexts = setup();
    const dialogue = acquire();
    const story = acquire();
    const thinking = acquire();
    expect(contexts).toHaveLength(1);
    expect(dialogue.context).toBe(story.context);
    expect(thinking.speech).toBe(story.speech);
    expect(dialogue.ambience).not.toBe(dialogue.speech);
    expect(dialogue.speech.connect).toHaveBeenCalledTimes(1);
    expect(dialogue.ambience.connect).toHaveBeenCalledWith(dialogue.context.destination);
  });
  it("ending the dialogue cannot close narration; only the last owner closes once", () => {
    const contexts = setup();
    const dialogue = acquire();
    const story = acquire();
    dialogue.release();
    dialogue.release();
    expect(contexts[0]?.close).not.toHaveBeenCalled();
    story.release();
    story.release();
    expect(contexts[0]?.close).toHaveBeenCalledTimes(1);
    expect(acquire().context).not.toBe(story.context);
    expect(contexts).toHaveLength(2);
  });
  it("returns to playback only after the last microphone capture releases", () => {
    const contexts = setup();
    const session = { type: "auto" };
    vi.stubGlobal("navigator", { audioSession: session });
    acquire();
    expect(session.type).toBe("playback");
    const first = beginAudioCapture();
    const second = beginAudioCapture();
    captureReleases.push(first, second);
    expect(session.type).toBe("auto");
    first();
    expect(session.type).toBe("auto");
    second();
    expect(session.type).toBe("playback");
    expect(contexts[0]?.resume).toHaveBeenCalledTimes(1);
  });
  it("real dialogue and thinking players release only their own shared leases", () => {
    const contexts = setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(new Uint8Array([1]))),
    );
    const story = acquire();
    const dialogue = new LiveSpeechPlayer(() => {});
    const thinking = new ThinkingSpeechPlayer();
    dialogue.unlock();
    thinking.unlock();
    expect(contexts).toHaveLength(1);
    dialogue.close();
    thinking.close();
    expect(contexts[0]?.close).not.toHaveBeenCalled();
    story.release();
    expect(contexts[0]?.close).toHaveBeenCalledTimes(1);
  });
  it("ignores unsupported audio-session setters without preventing voice playback", () => {
    setup();
    vi.stubGlobal("navigator", {
      audioSession: {
        set type(_value: string) {
          throw new Error("Unsupported");
        },
      },
    });
    expect(() => acquire()).not.toThrow();
    const release = beginAudioCapture();
    captureReleases.push(release);
    expect(() => release()).not.toThrow();
  });
});

describe("sound after an interruption", () => {
  it("builds a fresh sound on reset and marks earlier leases as stale", () => {
    const contexts = setup();
    const story = acquire();
    resetAudio();
    expect(contexts[0]?.close).toHaveBeenCalledTimes(1);
    expect(audioIsCurrent(story)).toBe(false);
    const renewed = acquire();
    expect(contexts).toHaveLength(2);
    expect(renewed.context).not.toBe(story.context);
    expect(audioIsCurrent(renewed)).toBe(true);
  });
  it("reports a sound that stays stopped, not a brief route change", () => {
    vi.useFakeTimers();
    try {
      const contexts = setup();
      acquire();
      const heard = vi.fn();
      const forget = onAudioInterrupted(heard);
      contexts[0]?.change("suspended");
      contexts[0]?.change("running");
      vi.advanceTimersByTime(AUDIO_INTERRUPTION_MS * 2);
      expect(heard).not.toHaveBeenCalled();
      contexts[0]?.change("interrupted");
      vi.advanceTimersByTime(AUDIO_INTERRUPTION_MS);
      expect(heard).toHaveBeenCalledTimes(1);
      forget();
    } finally {
      vi.useRealTimers();
    }
  });
});
