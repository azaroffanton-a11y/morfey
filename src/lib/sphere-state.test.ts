import { afterEach, describe, expect, it, vi } from "vitest";
import { createHoldGate } from "./sphere-state";

afterEach(() => vi.useRealTimers());

describe("Parent lock", () => {
  it("opens only after a continuous two-second hold", () => {
    vi.useFakeTimers();
    const open = vi.fn();
    const gate = createHoldGate(open);
    gate.start();
    vi.advanceTimersByTime(1999);
    expect(open).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("does not open after an interrupted hold or add separate holds together", () => {
    vi.useFakeTimers();
    const open = vi.fn();
    const gate = createHoldGate(open);
    gate.start();
    vi.advanceTimersByTime(1500);
    gate.cancel();
    vi.advanceTimersByTime(2000);
    expect(open).not.toHaveBeenCalled();
    gate.start();
    vi.advanceTimersByTime(1999);
    expect(open).not.toHaveBeenCalled();
    gate.cancel();
  });
});
