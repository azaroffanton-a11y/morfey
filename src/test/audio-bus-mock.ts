import { vi } from "vitest";

// Shared Web Audio bus methods; individual playback tests keep their own clocks/sources.
export class AudioBusMock {
  createGain() {
    const node = {
      gain: { value: 1 },
      connect: vi.fn((target: unknown) => target),
      disconnect: vi.fn(),
    };
    return node;
  }
  createBiquadFilter() {
    return {
      type: "lowpass",
      frequency: { value: 0, setTargetAtTime: vi.fn() },
      gain: { value: 0, setTargetAtTime: vi.fn() },
      Q: { value: 0 },
      connect: vi.fn((target: unknown) => target),
      disconnect: vi.fn(),
    };
  }
  createDelay() {
    return {
      delayTime: { value: 0 },
      connect: vi.fn((target: unknown) => target),
      disconnect: vi.fn(),
    };
  }
  createDynamicsCompressor() {
    return {
      threshold: { value: 0 },
      knee: { value: 0 },
      ratio: { value: 0 },
      attack: { value: 0 },
      release: { value: 0 },
      connect: vi.fn((target: unknown) => target),
      disconnect: vi.fn(),
    };
  }
}
