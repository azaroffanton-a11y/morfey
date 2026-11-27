import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Story } from "@/lib/types";
import { useStorySoundscape } from "./use-story-soundscape";

const mocks = vi.hoisted(() => ({
  unlock: vi.fn(),
  start: vi.fn(),
  quiet: vi.fn(),
  stop: vi.fn(),
  duck: vi.fn(),
  sfx: vi.fn(),
  mood: vi.fn(),
  prepare: vi.fn(),
  ambience: vi.fn(),
}));
vi.mock("@/lib/audio-engine", () => ({
  AudioDirector: class {
    music: object | null = null;
    unlock = mocks.unlock;
    startMusic(mood: string) {
      this.music = {};
      mocks.start(mood);
    }
    setMood = mocks.mood;
    duck = mocks.duck;
    quiet = mocks.quiet;
    stop = mocks.stop;
    sfx = mocks.sfx;
    prepare = mocks.prepare;
    setAmbience = mocks.ambience;
  },
}));
let tick: FrameRequestCallback = () => {};
const story = {
  id: "saved",
  title: "Ключ",
  mood: "wonder",
  scenes: [{ text: "Он повернул ключ. В комнате было тихо." }, { text: "Конец." }],
} as Story;
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
    tick = callback;
    return 1;
  });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Sphere soundscape lifecycle", () => {
  it("reaches full background gain in 450ms and keeps the same bed into narration", () => {
    const options = {
      story: null as Story | null,
      scene: 0,
      preparing: true,
      playing: false,
      speechLevel: { current: 0 },
      audio: { current: null as HTMLAudioElement | null },
      position: { current: { elapsed: 0, duration: 50 } },
    };
    const { result, rerender } = renderHook((props) => useStorySoundscape(props), {
      initialProps: options,
    });
    act(() => {
      result.current.unlock();
      tick(1000);
      tick(1450);
    });
    expect(mocks.duck).toHaveBeenLastCalledWith(false, 1, false);
    rerender({ ...options, story, preparing: false, playing: true });
    act(() => tick(1600));
    expect(mocks.start).toHaveBeenCalledTimes(1);
    expect(mocks.quiet).not.toHaveBeenCalled();
    expect(mocks.duck).toHaveBeenLastCalledWith(true, 1, false);
  });
  it("requires a touch unlock and quiets immediately on pause; stops on exit", () => {
    const audio = document.createElement("audio");
    Object.defineProperty(audio, "paused", { configurable: true, value: false });
    Object.defineProperty(audio, "duration", { configurable: true, value: 50 });
    const options = {
      story,
      scene: 0,
      preparing: false,
      playing: true,
      speechLevel: { current: 0.5 },
      audio: { current: audio },
    };
    const { result, rerender, unmount } = renderHook((props) => useStorySoundscape(props), {
      initialProps: options,
    });
    act(() => tick(1000));
    expect(mocks.start).not.toHaveBeenCalled();
    act(() => {
      result.current.unlock();
      tick(2000);
      tick(5100);
    });
    expect(mocks.start).toHaveBeenCalledWith("wonder");
    expect(mocks.duck).toHaveBeenLastCalledWith(true, 1, false);
    rerender({ ...options, playing: false });
    act(() => tick(5200));
    expect(mocks.quiet).toHaveBeenCalledTimes(1);
    expect(result.current.pulse.current).toBe(0);
    unmount();
    expect(mocks.stop).toHaveBeenCalledTimes(1);
  });
  it("keeps the bed through preparation, uses calm for the final scene and stops on page hide", () => {
    const options = {
      story: null as Story | null,
      scene: 0,
      preparing: true,
      playing: false,
      speechLevel: { current: 0 },
      audio: { current: null as HTMLAudioElement | null },
    };
    const { result, rerender } = renderHook((props) => useStorySoundscape(props), {
      initialProps: options,
    });
    act(() => {
      result.current.unlock();
      tick(1000);
    });
    expect(mocks.start).toHaveBeenCalledWith("wonder");
    rerender({ ...options, story, scene: 1 });
    act(() => tick(4000));
    expect(mocks.mood).toHaveBeenCalledWith("calm");
    act(() => window.dispatchEvent(new Event("pagehide")));
    expect(mocks.stop).toHaveBeenCalledTimes(1);
    expect(result.current.level.current).toBe(0);
  });
});
