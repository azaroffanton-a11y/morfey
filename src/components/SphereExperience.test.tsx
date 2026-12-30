import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SphereExperience } from "./SphereExperience";
import type { Story } from "@/lib/types";
import type { LiveEvent } from "@/hooks/use-live-voice";

const mocks = vi.hoisted(() => ({
  stopVoice: vi.fn(),
  startVoice: vi.fn(),
  stopNarration: vi.fn(),
  startNarration: vi.fn(),
  toggleNarration: vi.fn(),
  pauseNarration: vi.fn(),
  resumeNarration: vi.fn(),
  retryNarration: vi.fn(),
  pauseVoice: vi.fn(),
  unlock: vi.fn(),
  prepareNarration: vi.fn(async () => {}),
  seedOpening: vi.fn(),
  promote: vi.fn(() => true),
  save: vi.fn(async () => {}),
  saveEarly: vi.fn(async () => {}),
  generate: vi.fn(),
  refresh: vi.fn(),
  onEvent: null as ((event: LiveEvent) => void) | null,
  voicePhase: "listening" as "speaking" | "listening" | "thinking",
  soundOptions: null as { preparing: boolean } | null,
  narrationStatus: "playing" as "playing" | "paused" | "ended" | "idle" | "error",
  thinkingFor: null as string | null,
  finishThinking: vi.fn(async () => {}),
  position: { current: { elapsed: 100, duration: 0 } },
}));
vi.mock("@tanstack/react-router", () => ({
  ClientOnly: () => null,
  useNavigate: () => vi.fn(),
  useRouter: () => ({ preloadRoute: vi.fn(async () => undefined) }),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
// Fades are instant here: the tests check what is on screen, not the animation.
vi.mock("motion/react", async (original) => ({
  ...(await original<typeof import("motion/react")>()),
  useReducedMotion: () => true,
}));
vi.mock("@/components/AccountSession", () => ({
  useAccount: () => ({ user: { id: "owner" }, ready: true }),
}));
vi.mock("@/components/ParentLock", () => ({ ParentLock: () => null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/sphere-story.functions", () => ({
  loadSphereStory: vi.fn(),
  saveSpherePlayback: mocks.save,
  saveEarlyPlayback: mocks.saveEarly,
  getWaitingSpeech: vi.fn(async () => ({ audio: null })),
}));
vi.mock("@/lib/story-wait", () => ({ awaitSphereStory: mocks.generate }));
vi.mock("@/lib/universe.functions", () => ({ loadUniverse: mocks.refresh }));
vi.mock("@/hooks/use-live-voice", () => ({
  useLiveVoice: (options: { onEvent: (event: LiveEvent) => void }) => {
    mocks.onEvent = options.onEvent;
    return {
      status: "closed",
      phase: mocks.voicePhase,
      level: { current: 0 },
      error: null,
      audioRef: { current: null },
      stop: mocks.stopVoice,
      pause: mocks.pauseVoice,
      start: mocks.startVoice,
    };
  },
}));
vi.mock("@/hooks/use-story-narration", () => ({
  useStoryNarration: () => ({
    status: mocks.narrationStatus,
    scene: 1,
    elapsed: 100,
    error: null,
    level: { current: 0 },
    audioRef: { current: null },
    positionRef: mocks.position,
    blocked: false,
    start: mocks.startNarration,
    stop: mocks.stopNarration,
    toggle: mocks.toggleNarration,
    pause: mocks.pauseNarration,
    resume: mocks.resumeNarration,
    retry: mocks.retryNarration,
    unlock: mocks.unlock,
    prepare: mocks.prepareNarration,
    seedOpening: mocks.seedOpening,
    promote: mocks.promote,
  }),
}));
vi.mock("@/hooks/use-story-soundscape", () => ({
  useStorySoundscape: (options: { preparing: boolean }) => {
    mocks.soundOptions = options;
    return {
      unlock: mocks.unlock,
      stop: vi.fn(),
      finish: vi.fn(),
      level: { current: 0 },
      pulse: { current: 0 },
    };
  },
}));
vi.mock("@/hooks/use-thinking-speech", () => ({
  useThinkingSpeech: (request: string | null) => {
    mocks.thinkingFor = request;
    return {
      unlock: mocks.unlock,
      stop: vi.fn(),
      finish: mocks.finishThinking,
      level: { current: 0 },
    };
  },
}));
const story: Story = {
  id: "existing-story",
  title: "Сказка",
  summary: "",
  genre: "",
  mood: "calm",
  createdAt: "2026-11-24",
  scenes: [
    { title: "", text: "Начало", art: "moon", sfx: "" },
    { title: "", text: "Конец", art: "moon", sfx: "" },
  ],
};
vi.mock("@/lib/store", () => ({
  useUniverse: () => ({ stories: [story] }),
  replaceUniverse: vi.fn(),
}));
const restored = {
  id: "saved-request",
  status: "saved",
  story_id: story.id,
  scene: 1,
  elapsed: 80,
  finished: false,
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.narrationStatus = "playing";
  mocks.voicePhase = "listening";
  mocks.onEvent = null;
  mocks.thinkingFor = null;
  mocks.position.current = { elapsed: 100, duration: 0 };
  mocks.finishThinking.mockResolvedValue(undefined);
  mocks.refresh.mockResolvedValue({ stories: [story] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Sphere story completion", () => {
  it("fills verified-consent time with music before any story request and cancels cleanly", async () => {
    render(<SphereExperience />);
    act(() => mocks.onEvent?.({ type: "app.story.preparing" }));
    expect(mocks.soundOptions?.preparing).toBe(true);
    expect(mocks.generate).not.toHaveBeenCalled();
    act(() => mocks.onEvent?.({ type: "app.story.preparing.cancelled" }));
    expect(mocks.soundOptions?.preparing).toBe(false);
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it("continues from music directly to narration when unsafe handoff speech is skipped", async () => {
    mocks.narrationStatus = "idle";
    mocks.generate.mockResolvedValue({ storyId: story.id });
    render(<SphereExperience />);
    await act(async () =>
      mocks.onEvent?.({ type: "app.story.requested", requestId: "no-bridge", hasHandoff: false }),
    );
    expect(mocks.stopVoice).toHaveBeenCalledTimes(1);
    expect(mocks.startNarration).toHaveBeenCalledWith(story, 0, 0, true);
    expect(mocks.generate).toHaveBeenCalledTimes(1);
  });
  it("starts generation immediately during the greeting, ignores repeated handoffs and never overlaps voices", async () => {
    vi.useFakeTimers();
    mocks.narrationStatus = "idle";
    mocks.voicePhase = "speaking";
    mocks.generate.mockResolvedValue({ storyId: story.id });
    const { rerender } = render(<SphereExperience />);
    await act(async () => {
      mocks.onEvent?.({ type: "app.story.requested", requestId: "new-request" });
      mocks.onEvent?.({ type: "app.story.requested", requestId: "new-request" });
    });
    expect(mocks.generate).toHaveBeenCalledTimes(1);
    expect(mocks.stopVoice).not.toHaveBeenCalled();
    expect(mocks.startNarration).not.toHaveBeenCalled();
    // A 15–25-second interlude must not be cut by the old 12-second timer.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(25_000);
    });
    expect(mocks.stopVoice).not.toHaveBeenCalled();
    expect(mocks.startNarration).not.toHaveBeenCalled();
    mocks.voicePhase = "listening";
    rerender(<SphereExperience />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    // Transcript/phase gaps must not cut a still-loading or playing Yandex handoff.
    expect(mocks.stopVoice).not.toHaveBeenCalled();
    await act(async () => mocks.onEvent?.({ type: "app.speech.handoff.completed" }));
    expect(mocks.stopVoice).toHaveBeenCalledTimes(1);
    expect(mocks.startNarration).toHaveBeenCalledWith(story, 0, 0, true);
    expect(mocks.stopVoice.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.startNarration.mock.invocationCallOrder[0] ?? 0,
    );
  });
  it("ends a handoff with no speech signal at the bounded 90-second deadline without regenerating", async () => {
    vi.useFakeTimers();
    mocks.narrationStatus = "idle";
    mocks.generate.mockResolvedValue({ storyId: story.id });
    render(<SphereExperience />);
    await act(async () =>
      mocks.onEvent?.({ type: "app.story.requested", requestId: "silent-request" }),
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(89_999);
    });
    expect(mocks.startNarration).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(mocks.stopVoice).toHaveBeenCalledTimes(1);
    expect(mocks.startNarration).toHaveBeenCalledWith(story, 0, 0, true);
    expect(mocks.generate).toHaveBeenCalledTimes(1);
  });
  it("does not play a late generation result after the child cancels preparation", async () => {
    mocks.narrationStatus = "idle";
    let finish: (value: { storyId: string }) => void = () => {};
    mocks.generate.mockReturnValue(
      new Promise<{ storyId: string }>((resolve) => {
        finish = resolve;
      }),
    );
    const { container } = render(<SphereExperience />);
    act(() => mocks.onEvent?.({ type: "app.story.requested", requestId: "cancel-request" }));
    const touch = container.querySelector(".sphere-touch");
    if (!touch) throw new Error("Missing Sphere touch");
    fireEvent.click(touch);
    await act(async () => {
      finish({ storyId: story.id });
    });
    expect(mocks.generate).toHaveBeenCalledTimes(1);
    expect(mocks.startNarration).not.toHaveBeenCalled();
    expect(mocks.save).toHaveBeenCalledWith({
      data: { storyId: story.id, scene: 0, elapsed: 0, finished: true, playbackOutcome: "stopped" },
    });
  });
  it("continues into the ready story if the bridge voice closes, without waiting 90 seconds", async () => {
    mocks.narrationStatus = "idle";
    mocks.generate.mockResolvedValue({ storyId: story.id });
    render(<SphereExperience />);
    await act(async () =>
      mocks.onEvent?.({ type: "app.story.requested", requestId: "closed-bridge" }),
    );
    expect(mocks.startNarration).not.toHaveBeenCalled();
    await act(async () => mocks.onEvent?.({ type: "app.closed" }));
    expect(mocks.startNarration).toHaveBeenCalledWith(story, 0, 0, true);
    expect(mocks.generate).toHaveBeenCalledTimes(1);
  });
  it("writes under the bridge, speaks reminders while waiting, and drains the current reminder before narration", async () => {
    mocks.narrationStatus = "idle";
    let resolveStory: (value: { storyId: string }) => void = () => {};
    let finishLine: () => void = () => {};
    mocks.generate.mockReturnValue(
      new Promise<{ storyId: string }>((resolve) => {
        resolveStory = resolve;
      }),
    );
    mocks.finishThinking.mockReturnValue(
      new Promise<void>((resolve) => {
        finishLine = resolve;
      }),
    );
    render(<SphereExperience />);
    act(() => mocks.onEvent?.({ type: "app.story.preparing" }));
    act(() =>
      mocks.onEvent?.({ type: "app.story.requested", requestId: "whole-chain", hasHandoff: true }),
    );
    expect(mocks.generate).toHaveBeenCalledTimes(1);
    expect(mocks.thinkingFor).toBeNull(); // Never two voices during the initial bridge.
    expect(mocks.soundOptions?.preparing).toBe(true);
    await act(async () => mocks.onEvent?.({ type: "app.speech.handoff.completed" }));
    expect(mocks.thinkingFor).toBe("whole-chain");
    expect(mocks.soundOptions?.preparing).toBe(true);
    await act(async () => resolveStory({ storyId: story.id }));
    expect(mocks.prepareNarration).toHaveBeenCalledWith(story);
    expect(mocks.finishThinking).toHaveBeenCalledTimes(1);
    expect(mocks.startNarration).not.toHaveBeenCalled();
    await act(async () => finishLine());
    expect(mocks.startNarration).toHaveBeenCalledWith(story, 0, 0, true);
    expect(mocks.thinkingFor).toBeNull();
    expect(mocks.generate).toHaveBeenCalledTimes(1);
  });
  it("stops the voice on completion and wakes only on a fresh touch, not by resuming the ended story", async () => {
    const { rerender } = render(<SphereExperience restored={restored} />);
    fireEvent.click(await screen.findByRole("button", { name: "Продолжить" }));
    expect(mocks.startNarration).toHaveBeenCalledTimes(1);
    mocks.narrationStatus = "ended";
    rerender(<SphereExperience restored={restored} />);
    await waitFor(() =>
      expect(mocks.save).toHaveBeenCalledWith({
        data: {
          storyId: story.id,
          scene: 1,
          elapsed: 100,
          finished: true,
          playbackOutcome: "completed",
        },
      }),
    );
    expect(mocks.stopVoice).toHaveBeenCalledTimes(1);
    expect(mocks.stopNarration).toHaveBeenCalledTimes(1);
    expect(mocks.startVoice).not.toHaveBeenCalled();
    mocks.narrationStatus = "idle";
    act(() => rerender(<SphereExperience restored={restored} />));
    fireEvent.click(screen.getByRole("button", { name: "Разбудить Морфея" }));
    expect(mocks.startVoice).toHaveBeenCalledTimes(1);
    expect(mocks.startNarration).toHaveBeenCalledTimes(1);
  });
  it("does not treat a paused story as completed or stop it", async () => {
    const { rerender } = render(<SphereExperience restored={restored} />);
    fireEvent.click(await screen.findByRole("button", { name: "Продолжить" }));
    mocks.narrationStatus = "paused";
    rerender(<SphereExperience restored={restored} />);
    expect(mocks.stopVoice).not.toHaveBeenCalled();
    expect(mocks.stopNarration).not.toHaveBeenCalled();
    expect(mocks.save).toHaveBeenCalledWith({
      data: {
        storyId: story.id,
        scene: 1,
        elapsed: 100,
        finished: false,
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Продолжить сказку" }));
    expect(mocks.toggleNarration).toHaveBeenCalledTimes(1);
    expect(mocks.startVoice).not.toHaveBeenCalled();
  });
});

describe("an interrupted evening", () => {
  function hide(hidden: boolean) {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
  }
  afterEach(() => {
    Reflect.deleteProperty(document, "hidden");
  });
  it("holds a sounding tale at its place and continues it from the pause screen", async () => {
    render(<SphereExperience restored={restored} />);
    // After a reload the same screen offers the saved tale; continuing lifts it.
    expect(await screen.findByRole("dialog", { name: "Связь приостановлена" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Продолжить" }));
    expect(mocks.startNarration).toHaveBeenCalledWith(story, 1, 80);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    hide(true);
    expect(mocks.pauseNarration).toHaveBeenCalledTimes(1);
    expect(mocks.stopNarration).not.toHaveBeenCalled();
    hide(false);
    // Coming back alone changes nothing: the evening waits for the button.
    expect(screen.getByRole("dialog", { name: "Связь приостановлена" })).toBeTruthy();
    expect(mocks.resumeNarration).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Продолжить" }));
    expect(mocks.resumeNarration).toHaveBeenCalledTimes(1);
    expect(mocks.startNarration).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
  it("leaves a tale the listener paused himself alone", async () => {
    mocks.narrationStatus = "paused";
    render(<SphereExperience restored={restored} />);
    fireEvent.click(await screen.findByRole("button", { name: "Продолжить" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    hide(true);
    expect(mocks.pauseNarration).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("offers to continue a talk that broke off and starts it again on the button", async () => {
    mocks.narrationStatus = "idle";
    render(<SphereExperience />);
    // An ending the caller asked for is not an interruption.
    act(() => mocks.onEvent?.({ type: "app.closed", interrupted: false }));
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => mocks.onEvent?.({ type: "app.closed", interrupted: true }));
    expect(screen.getByRole("dialog", { name: "Связь приостановлена" })).toBeTruthy();
    expect(mocks.startVoice).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Продолжить" }));
    expect(mocks.startVoice).toHaveBeenCalledTimes(1);
  });
  it("does not take the tale it is telling for one to restore when the saved request is re-read", async () => {
    mocks.narrationStatus = "idle";
    const id = "0100b49e-f7a9-49cf-a5bf-a0f6a3fce557";
    let deliver: (value: { storyId: string }) => void = () => {};
    let opening: (scene: { title: string; sceneTitle: string; text: string; url: string }) => void =
      () => {};
    mocks.generate.mockImplementation((_id: string, _poll: unknown, first: typeof opening) => {
      opening = first;
      return new Promise<{ storyId: string }>((resolve) => {
        deliver = resolve;
      });
    });
    const view = render(<SphereExperience />);
    await act(async () =>
      mocks.onEvent?.({ type: "app.story.requested", requestId: id, hasHandoff: false }),
    );
    await act(async () =>
      opening({ title: "Сказка", sceneTitle: "", text: "Начало", url: "https://test.invalid/0.mp3" }),
    );
    expect(mocks.startNarration).toHaveBeenCalledTimes(1);
    await act(async () => deliver({ storyId: story.id }));
    // The link came back and the saved request was read again: the sounding tale stays
    // where it is instead of being offered from its saved beginning.
    view.rerender(
      <SphereExperience
        restored={{ id, status: "saved", story_id: story.id, scene: 0, elapsed: 0, finished: false }}
      />,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(mocks.promote).toHaveBeenCalledWith(story);
    expect(mocks.startNarration).toHaveBeenCalledTimes(1);
  });
  it("keeps the place inside the opening that sounds before the tale is saved", async () => {
    mocks.narrationStatus = "playing";
    const id = "0100b49e-f7a9-49cf-a5bf-a0f6a3fce557";
    let opening: (scene: { title: string; sceneTitle: string; text: string; url: string }) => void =
      () => {};
    mocks.generate.mockImplementation((_id: string, _poll: unknown, first: typeof opening) => {
      opening = first;
      return new Promise<{ storyId: string }>(() => {});
    });
    render(<SphereExperience />);
    await act(async () =>
      mocks.onEvent?.({ type: "app.story.requested", requestId: id, hasHandoff: false }),
    );
    await act(async () =>
      opening({ title: "Сказка", sceneTitle: "", text: "Начало", url: "https://test.invalid/0.mp3" }),
    );
    hide(true);
    expect(mocks.saveEarly).toHaveBeenCalledWith({ data: { requestId: id, elapsed: 100 } });
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it("goes on from the same word when the saved tale cannot take over the sounding opening", async () => {
    mocks.narrationStatus = "idle";
    mocks.promote.mockReturnValueOnce(false);
    let deliver: (value: { storyId: string }) => void = () => {};
    let opening: (scene: { title: string; sceneTitle: string; text: string; url: string }) => void =
      () => {};
    mocks.generate.mockImplementation((_id: string, _poll: unknown, first: typeof opening) => {
      opening = first;
      return new Promise<{ storyId: string }>((resolve) => {
        deliver = resolve;
      });
    });
    render(<SphereExperience />);
    await act(async () =>
      mocks.onEvent?.({ type: "app.story.requested", requestId: "fallback", hasHandoff: false }),
    );
    await act(async () =>
      opening({ title: "Сказка", sceneTitle: "", text: "Начало", url: "https://test.invalid/0.mp3" }),
    );
    mocks.position.current = { elapsed: 42, duration: 90 };
    await act(async () => deliver({ storyId: story.id }));
    expect(mocks.startNarration).toHaveBeenLastCalledWith(story, 0, 42, true);
  });
  it("keeps a tale that became ready under the pause screen silent until continued", async () => {
    mocks.narrationStatus = "idle";
    let deliver: (value: { storyId: string }) => void = () => {};
    mocks.generate.mockReturnValue(
      new Promise<{ storyId: string }>((resolve) => {
        deliver = resolve;
      }),
    );
    render(<SphereExperience />);
    await act(async () =>
      mocks.onEvent?.({ type: "app.story.requested", requestId: "paused-wait", hasHandoff: false }),
    );
    hide(true);
    expect(mocks.soundOptions?.preparing).toBe(false);
    expect(mocks.thinkingFor).toBeNull();
    await act(async () => deliver({ storyId: story.id }));
    expect(mocks.startNarration).toHaveBeenCalledWith(story, 0, 0, false);
    mocks.narrationStatus = "paused";
    hide(false);
    fireEvent.click(screen.getByRole("button", { name: "Продолжить" }));
    expect(mocks.resumeNarration).toHaveBeenCalledTimes(1);
  });
});

it("shows the pause screen on re-entry to an interrupted talk", () => {
  render(<SphereExperience interruptedTalk />);
  expect(screen.getByRole("dialog", { name: "Связь приостановлена" })).toBeTruthy();
  expect(mocks.startVoice).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Продолжить" }));
  expect(mocks.startVoice).toHaveBeenCalledTimes(1);
});

it("offers explicit recovery on the pause screen after narration failure", async () => {
  mocks.narrationStatus = "error";
  render(<SphereExperience interruptedTalk />);
  expect(await screen.findByRole("dialog", {name:"Связь приостановлена"})).toBeTruthy();
  fireEvent.click(screen.getByRole("button", {name:"Попробовать озвучить снова"}));
  expect(mocks.retryNarration).toHaveBeenCalledTimes(1);
});

it("finishes a restored tale durably from its saved position before dismissing the pause", async () => {
  mocks.narrationStatus="idle";
  render(<SphereExperience restored={restored} />);
  fireEvent.click(await screen.findByRole("button",{name:"Завершить сказку"}));
  await waitFor(()=>expect(mocks.save).toHaveBeenCalledWith({data:{storyId:story.id,scene:1,elapsed:80,finished:true,playbackOutcome:"stopped"}}));
  await waitFor(()=>expect(screen.queryByRole("dialog")).toBeNull());
});

it("opens a saved tale whose first recording failed so the pause screen can rescue it", async () => {
  mocks.narrationStatus = "idle";
  mocks.generate.mockResolvedValue({ storyId: story.id });
  mocks.prepareNarration.mockRejectedValueOnce(new Error("Озвучка этой части не завершилась."));
  render(<SphereExperience />);
  await act(async () =>
    mocks.onEvent?.({ type: "app.story.requested", requestId: "lost-opening", hasHandoff: false }),
  );
  expect(mocks.startNarration).toHaveBeenCalledWith(story, 0, 0, true);
  expect(screen.queryByRole("alert")).toBeNull();
});
