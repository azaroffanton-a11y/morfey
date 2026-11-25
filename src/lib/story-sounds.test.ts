import { describe, expect, it } from "vitest";
import { groundedSoundAnchors, STORY_SOUNDS } from "./story-sounds";
describe("grounded cinematic events", () => {
  it("does not turn glowing droplets or traces into an audible magical effect", () => {
    expect(
      groundedSoundAnchors("Светящиеся капли оставили следы на доске.", [
        { kind: "sparkle", anchor: "Светящиеся капли" },
        { kind: "chime", anchor: "оставили следы на доске" },
      ]),
    ).toEqual([]);
  });
  it("retains a magical chime only when its exact anchor describes a sounding event", () => {
    expect(
      groundedSoundAnchors("После поворота ключа раздался тихий перезвон.", [
        { kind: "chime", anchor: "раздался тихий перезвон" },
      ]),
    ).toEqual([{ kind: "chime", anchor: "раздался тихий перезвон" }]);
  });
  it("does not use a nearby bell to make a silent glowing key sound", () => {
    expect(
      groundedSoundAnchors("Колокольчик зазвенел, а ключ засветился.", [
        { kind: "sparkle", anchor: "ключ засветился" },
      ]),
    ).toEqual([]);
  });
  it("rejects expressly silent ringing imagery", () => {
    expect(
      groundedSoundAnchors("Бесшумно звенели нарисованные звёзды.", [
        { kind: "sparkle", anchor: "звенели нарисованные звёзды" },
      ]),
    ).toEqual([]);
  });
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
