import { describe, expect, it } from "vitest";
import { keyboardArea } from "./keyboard-area";

describe("keyboard area", () => {
  it("leaves the screen full while no keyboard is shown", () => {
    expect(keyboardArea(874, { height: 874, offsetTop: 0 })).toBeNull();
  });

  it("ignores a visible area short only by the status bar", () => {
    expect(keyboardArea(874, { height: 815, offsetTop: 0 })).toBeNull();
  });

  it("ends exactly where the keyboard begins", () => {
    expect(keyboardArea(874, { height: 404, offsetTop: 0 })).toEqual({ top: 0, height: 404 });
  });

  it("follows the visible area when the phone shifts it up for the field", () => {
    expect(keyboardArea(874, { height: 404.4, offsetTop: 99.6 })).toEqual({
      top: 100,
      height: 404,
    });
  });
});
