import { describe, expect, it } from "vitest";
import { groundedSoundAnchors, STORY_SOUNDS } from "./story-sounds";
describe("grounded cinematic events", () => {
  it("retains only exact audible text anchors", () => {
    expect(
      groundedSoundAnchors("Дверца тихо скрипнула.", [
        { kind: "door", anchor: "Дверца тихо скрипнула" },
        { kind: "water", anchor: "Зажурчала вода" },
      ]),
    ).toEqual([{ kind: "door", anchor: "Дверца тихо скрипнула" }]);
  });
  it("rejects a negated sound event", () => {
    expect(
      groundedSoundAnchors("Дверца не скрипнула.", [
        { kind: "door", anchor: "Дверца не скрипнула" },
      ]),
    ).toEqual([]);
  });
  it("supports twenty distinct kinds and caps semantic cues at three without duplicate kinds", () => {
    expect(STORY_SOUNDS).toHaveLength(20);
    const text = "Страницы шелестят. Сова ухнула. Вода журчит. Огонь трещит.";
    expect(
      groundedSoundAnchors(text, [
        { kind: "pages", anchor: "Страницы шелестят" },
        { kind: "owl", anchor: "Сова ухнула" },
        { kind: "water", anchor: "Вода журчит" },
        { kind: "fire", anchor: "Огонь трещит" },
      ]),
    ).toHaveLength(3);
  });
});
