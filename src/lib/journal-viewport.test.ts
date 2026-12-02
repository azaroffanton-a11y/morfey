import { describe, expect, it } from "vitest";
import { fullWindowHeight, journalBox } from "./journal-viewport";

describe("journal viewport", () => {
  it("lifts the journal above the keyboard only while a field is being typed in", () => {
    expect(
      journalBox({ full: 874, view: { height: 520, offsetTop: 0 }, typing: true, installed: true }),
    ).toEqual({ top: 0, height: 520, keyboard: true });
  });

  it("returns to the full window when the keyboard closes but the phone still reports a short area", () => {
    const full = fullWindowHeight(874, 812, { installed: true, typing: false, turned: false });
    expect(full).toBe(874);
    expect(
      journalBox({ full, view: { height: 812, offsetTop: 0 }, typing: false, installed: true }),
    ).toEqual({ top: 0, height: 874, keyboard: false });
    // Even a keyboard-sized shortfall is ignored once nothing is being typed.
    expect(
      journalBox({ full, view: { height: 520, offsetTop: 0 }, typing: false, installed: true })
        .height,
    ).toBe(874);
  });

  it("follows the live window in a browser tab and after rotation", () => {
    expect(fullWindowHeight(874, 760, { installed: false, typing: false, turned: false })).toBe(760);
    expect(fullWindowHeight(874, 402, { installed: true, typing: false, turned: true })).toBe(402);
    expect(fullWindowHeight(874, 500, { installed: false, typing: true, turned: false })).toBe(874);
    expect(
      journalBox({ full: 760, view: { height: 760, offsetTop: 0 }, typing: false, installed: false })
        .height,
    ).toBeNull();
  });
});
