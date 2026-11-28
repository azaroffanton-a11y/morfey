import { describe, expect, it } from "vitest";
import { identityChange } from "./profile-settings";

describe("profile identity edits", () => {
  it("writes only the name key, trimmed, without replacing other profile details", () => {
    expect(identityChange("name", "  Миша  ")).toEqual({
      key: "child:name",
      category: "fact",
      text: "Миша",
      deleted: false,
    });
    expect(() => identityChange("name", " ")).toThrow();
    expect(() => identityChange("name", "я".repeat(31))).toThrow();
  });
  it("sends numeric whole years from 2 through 12 to the existing age mutation", () => {
    expect(identityChange("age", "2").text).toBe("2");
    expect(identityChange("age", "12").text).toBe("12");
    for (const invalid of ["", "1", "13", "4.5", "четыре"]) {
      expect(() => identityChange("age", invalid)).toThrow();
    }
  });
});
