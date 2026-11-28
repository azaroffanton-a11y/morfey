import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ParentLock } from "./ParentLock";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Parent access haptics", () => {
  it("vibrates once for 15ms only after the continuous two-second hold succeeds", () => {
    vi.useFakeTimers();
    const vibrate = vi.fn();
    Object.defineProperty(navigator, "vibrate", { configurable: true, value: vibrate });
    const open = vi.fn();
    render(<ParentLock onOpen={open} />);
    const button = screen.getByRole("button");
    fireEvent.keyDown(button, { key: "Enter" });
    vi.advanceTimersByTime(1999);
    expect(vibrate).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(vibrate).toHaveBeenCalledExactlyOnceWith(15);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("does not vibrate or open when the hold is cancelled", () => {
    vi.useFakeTimers();
    const vibrate = vi.fn();
    Object.defineProperty(navigator, "vibrate", { configurable: true, value: vibrate });
    const open = vi.fn();
    render(<ParentLock onOpen={open} />);
    const button = screen.getByRole("button");
    fireEvent.keyDown(button, { key: "Enter" });
    vi.advanceTimersByTime(1000);
    fireEvent.keyUp(button, { key: "Enter" });
    vi.advanceTimersByTime(2000);
    expect(vibrate).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });
});