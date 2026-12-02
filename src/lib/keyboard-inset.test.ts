import { describe, expect, it } from "vitest";
import { keyboardInsets } from "./keyboard-inset";

describe("keyboard insets", () => {
  it("fills the whole window while no keyboard is shown", () => {
    expect(keyboardInsets(874, { height: 874, offsetTop: 0 })).toEqual({ top: 0, bottom: 0 });
  });

  it("stays full when the phone reports heights short by its status bar", () => {
    expect(keyboardInsets(874, { height: 812, offsetTop: 0 })).toEqual({ top: 0, bottom: 0 });
    expect(keyboardInsets(812, { height: 812, offsetTop: 0 })).toEqual({ top: 0, bottom: 0 });
  });

  it("ends right above the keyboard, whatever has focus", () => {
    expect(keyboardInsets(874, { height: 538, offsetTop: 0 })).toEqual({ top: 0, bottom: 336 });
  });

  it("follows the visible area when the phone shifts it under the keyboard", () => {
    expect(keyboardInsets(874, { height: 538.4, offsetTop: 99.6 })).toEqual({
      top: 100,
      bottom: 236,
    });
  });

  it("needs no inset when the window itself shrinks for the keyboard", () => {
    expect(keyboardInsets(538, { height: 538, offsetTop: 0 })).toEqual({ top: 0, bottom: 0 });
  });
});
