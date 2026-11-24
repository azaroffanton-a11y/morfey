import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SphereExperience } from "./SphereExperience";
import type { Story } from "@/lib/types";

const mocks = vi.hoisted(() => ({
  stopVoice: vi.fn(),
  startVoice: vi.fn(),
  stopNarration: vi.fn(),
  startNarration: vi.fn(),
  toggleNarration: vi.fn(),
  unlock: vi.fn(),
  save: vi.fn(async () => {}),
  narrationStatus: "playing" as "playing" | "paused" | "ended" | "idle",
}));
vi.mock("@tanstack/react-router", () => ({
  ClientOnly: () => null,
  useNavigate: () => vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/components/AccountSession", () => ({
  useAccount: () => ({ user: { id: "owner" }, ready: true }),
}));
vi.mock("@/components/ParentLock", () => ({ ParentLock: () => null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/sphere-story.functions", () => ({
  loadSphereStory: vi.fn(),
  startSphereStory: vi.fn(),
  saveSpherePlayback: mocks.save,
}));
vi.mock("@/lib/universe.functions", () => ({ loadUniverse: vi.fn() }));
vi.mock("@/hooks/use-live-voice", () => ({
  useLiveVoice: () => ({
    status: "closed",
    phase: "listening",
    level: { current: 0 },
    error: null,
    audioRef: { current: null },
    stop: mocks.stopVoice,
    start: mocks.startVoice,
  }),
}));
vi.mock("@/hooks/use-story-narration", () => ({
  useStoryNarration: () => ({
    status: mocks.narrationStatus,
    scene: 1,
    elapsed: 100,
    error: null,
    level: { current: 0 },
    audioRef: { current: null },
    blocked: false,
    start: mocks.startNarration,
    stop: mocks.stopNarration,
    toggle: mocks.toggleNarration,
    unlock: mocks.unlock,
  }),
}));
const story: Story = {
  id: "existing-story",
  title: "Сказка",
  summary: "",
  genre: "",
  mood: "calm",
  createdAt: "2026-11-24",
  characterIds: [],
  artifactIds: [],
  locationId: "",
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
});
afterEach(cleanup);

describe("Sphere story completion", () => {
  it("stops the voice on completion and wakes only on a fresh touch, not by resuming the ended story", async () => {
    const { rerender } = render(<SphereExperience restored={restored} />);
    fireEvent.click(await screen.findByRole("button", { name: "Продолжить сказку" }));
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
    fireEvent.click(screen.getByRole("button", { name: "Разбудить Сферу" }));
    expect(mocks.startVoice).toHaveBeenCalledTimes(1);
    expect(mocks.startNarration).toHaveBeenCalledTimes(1);
  });
  it("does not treat a paused story as completed or stop it", async () => {
    const { rerender } = render(<SphereExperience restored={restored} />);
    fireEvent.click(await screen.findByRole("button", { name: "Продолжить сказку" }));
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
