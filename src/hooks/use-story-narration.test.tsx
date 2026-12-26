import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Story } from "@/lib/types";
import { useStoryNarration } from "./use-story-narration";

const { getSegment } = vi.hoisted(() => ({
  getSegment: vi.fn(async () => ({ url: "https://example.test/saved-audio.mp3" })),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => getSegment }));
vi.mock("@/lib/sphere-story.functions", () => ({ getNarrationSegment: () => {} }));

const story = {
  id: "saved-story",
  scenes: [{ text: "Начало." }, { text: "Конец." }],
} as Story;

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    Object.defineProperty(this, "paused", { configurable: true, value: true });
  });
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(async function (
    this: HTMLMediaElement,
  ) {
    Object.defineProperty(this, "paused", { configurable: true, value: false });
    this.dispatchEvent(new Event("playing"));
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function setup() {
  const audio = document.createElement("audio");
  // Attach before the hook's mount effects, as React does for a rendered audio element.
  const mounted = renderHook(() => {
    const narration = useStoryNarration();
    narration.audioRef.current = audio;
    return narration;
  });
  Object.defineProperty(audio, "duration", { configurable: true, value: 100 });
  return { ...mounted, audio };
}

describe("Saved narration playback", () => {
  it("keeps final audio fully audible, retains the same source and completes only on its ended event", async () => {
    const { result, audio } = setup();
    act(() => result.current.start(story, 1));
    await waitFor(() => expect(result.current.status).toBe("playing"));
    const source = audio.src;
    act(() => {
      audio.currentTime = 95;
      audio.dispatchEvent(new Event("timeupdate"));
    });
    expect(audio.volume).toBe(1);
    expect(audio.playbackRate).toBe(1);
    expect(audio.preservesPitch).toBe(true);
    expect(audio.src).toBe(source);
    expect(result.current.status).toBe("playing");
    act(() => audio.dispatchEvent(new Event("ended")));
    expect(result.current.status).toBe("ended");
  });
  it("preserves softening through pause/resume and resets it on stop", async () => {
    const { result, audio } = setup();
    act(() => result.current.start(story, 1));
    await waitFor(() => expect(result.current.status).toBe("playing"));
    act(() => {
      audio.currentTime = 95;
      audio.dispatchEvent(new Event("timeupdate"));
    });
    const volume = audio.volume;
    act(() => result.current.toggle());
    expect(result.current.status).toBe("paused");
    expect(audio.volume).toBe(volume);
    act(() => result.current.toggle());
    await waitFor(() => expect(result.current.status).toBe("playing"));
    expect(audio.volume).toBe(volume);
    act(() => result.current.stop());
    expect(result.current.status).toBe("idle");
    expect(audio.volume).toBe(1);
    expect(audio.playbackRate).toBe(1);
    expect(audio.getAttribute("src")).toBeNull();
  });
  it("does not finish or soften an intermediate scene", async () => {
    const { result, audio } = setup();
    act(() => result.current.start(story));
    await waitFor(() => expect(result.current.status).toBe("playing"));
    act(() => {
      audio.currentTime = 99;
      audio.dispatchEvent(new Event("timeupdate"));
    });
    expect(audio.volume).toBe(1);
    expect(audio.playbackRate).toBe(1);
    act(() => audio.dispatchEvent(new Event("ended")));
    await waitFor(() => expect(result.current.scene).toBe(1));
    expect(result.current.status).not.toBe("ended");
  });
});

it("reopens only the failed scene on an explicit paid retry, without automatic replay", async () => {
 getSegment.mockClear();
 getSegment.mockRejectedValueOnce(new Error("failed narration"));
 const single = {...story,scenes:[{text:"Начало."}]} as Story;
 const {result}=setup();
 act(()=>result.current.start(single));
 await waitFor(()=>expect(result.current.status).toBe("error"));
 expect(getSegment).toHaveBeenCalledTimes(1);
 act(()=>result.current.retry());
 await waitFor(()=>expect(result.current.status).toBe("playing"));
 expect(getSegment).toHaveBeenCalledTimes(2);
 expect(getSegment).toHaveBeenLastCalledWith({data:{storyId:single.id,scene:0,retry:true}});
});
