import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useUniverse } from "./store";
import { createDemoWorld } from "@/test/demo-world";

afterEach(() => localStorage.clear());

describe("fresh account privacy", () => {
  it("never shows a world left in the browser by an earlier account", () => {
    const left = createDemoWorld();
    localStorage.setItem(
      "story-universe-v1",
      JSON.stringify({ ...left, child: { ...left.child, name: "Чужой" } }),
    );
    localStorage.setItem("story-universe-v1-owner", "deleted-account");
    const { result } = renderHook(() => useUniverse());
    expect(result.current.child.name).not.toBe("Чужой");
  });
});
