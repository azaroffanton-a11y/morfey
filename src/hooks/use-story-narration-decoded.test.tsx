import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Story } from "@/lib/types";
import { useStoryNarration } from "./use-story-narration";

const { getSegment } = vi.hoisted(() => ({
  getSegment: vi.fn(async ({ data }: { data: { scene: number } }) => ({
    url: `https://test.invalid/${data.scene}.mp3`,
  })),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => getSegment }));
vi.mock("@/lib/sphere-story.functions", () => ({ getNarrationSegment: () => {} }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("decoded narration clock", () => {
  it("loads and decodes the next scene before the first ends and schedules zero added gap", async () => {
    const nodes: {
      start: ReturnType<typeof vi.fn>;
      stop: ReturnType<typeof vi.fn>;
      onended: (() => void) | null;
    }[] = [];
    const decode = vi.fn(async () => ({ duration: 10 }));
    class Context {
      state = "running";
      currentTime = 0;
      destination = {};
      resume = vi.fn(async () => {});
      close = vi.fn(async () => {});
      decodeAudioData = decode;
      createAnalyser() {
        return { fftSize: 256, connect: vi.fn(), getByteTimeDomainData: vi.fn() };
      }
      createBufferSource() {
        const node = {
          buffer: null,
          connect: vi.fn(),
          disconnect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
          onended: null as (() => void) | null,
        };
        nodes.push(node);
        return node;
      }
    }
    vi.stubGlobal("AudioContext", Context);
    const fetcher = vi.fn(async () => new Response(new Uint8Array([1, 2, 3])));
    vi.stubGlobal("fetch", fetcher);
    const story = {
      id: "private-story",
      scenes: [{ text: "Начало." }, { text: "Конец." }],
    } as Story;
    const { result } = renderHook(() => useStoryNarration());
    act(() => result.current.start(story));
    await waitFor(() => expect(nodes).toHaveLength(2));
    expect(decode).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(nodes[0]?.start).toHaveBeenCalledWith(0.015, 0);
    expect(nodes[1]?.start).toHaveBeenCalledWith(10.015, 0);
    act(() => nodes[0]?.onended?.());
    expect(result.current.scene).toBe(1);
    expect(result.current.status).toBe("playing");
    expect(getSegment).toHaveBeenCalledTimes(2);
    act(() => result.current.stop());
    expect(nodes[1]?.stop).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("idle");
  });
});
