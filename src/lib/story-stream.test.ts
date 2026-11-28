import { describe, expect, it } from "vitest";
import { firstClosedScene } from "./story-stream";
import { parseProse, storyText } from "./storycraft";

describe("immutable streamed opening", () => {
  it("waits for the next complete heading and never narrates the working plan or headings", () => {
    const start =
      "План\nТайна и развязка.\n\n# След\n## Первая сцена\nОн открыл коробку.\n\n— Кто там?\n";
    expect(firstClosedScene(start)).toBeNull();
    expect(firstClosedScene(start + "## Продолжение")).toBeNull();
    const full = start + "## Продолжение\nВ коробке звякнул ключ.";
    const first = firstClosedScene(full);
    expect(first?.text).toBe("Он открыл коробку.\n\n— Кто там?");
    expect(first?.text).toBe(parseProse(storyText(full)).scenes[0]?.text);
  });
  it("keeps unmarked prose for the normal finished-story path", () => {
    expect(firstClosedScene("Он нашёл ключ. Затем открыл дверь.")).toBeNull();
  });
});
