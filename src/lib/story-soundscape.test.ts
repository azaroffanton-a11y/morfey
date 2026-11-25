import { describe, expect, it } from "vitest";
import { crossedSoundCues, sceneSoundCues, soundscapeGain } from "./story-soundscape";

describe("quiet text-grounded scene effects", () => {
  it("maps a turning key to click without changing prose", () => {
    const text = "Антоша подошёл к двери. Он повернул ключ, и дверца открылась. За ней было тихо.";
    const cues = sceneSoundCues(text);
    expect(cues.map((cue) => cue.kind)).toEqual(["click"]);
    expect(cues[0]?.progress).toBeGreaterThan(0.2);
    expect(cues[0]?.progress).toBeLessThan(0.86);
    expect(sceneSoundCues(text, "Длинное название новой сказки.")[0]?.progress).toBeGreaterThan(
      cues[0]?.progress ?? 1,
    );
  });
  it("does not sound a mentioned object or a negated event", () => {
    expect(sceneSoundCues("В кармане лежал ключ. Замок не щёлкнул. Вдали было озеро.")).toEqual([]);
  });
  it("caps effects at two per scene and deduplicates repeated sounds", () => {
    const text =
      "Ветерок подул в листве. Потом они долго молча рассматривали тропинку у дома и шли рядом. Зажурчал ручей. Ребята долго смотрели на прозрачную воду. Он повернул ключ. Щёлкнул замок.";
    expect(sceneSoundCues(text).map((cue) => cue.kind)).toEqual(["wind", "water"]);
    expect(
      sceneSoundCues("Щёлкнул замок. Они долго рассматривали открытую дверь. Снова щёлкнул замок."),
    ).toHaveLength(1);
  });
  it("fires only crossings in actual media time and skips seek bursts", () => {
    const cues = [{ id: 0, kind: "click" as const, progress: 0.5 }];
    expect(crossedSoundCues(cues, 49.9, 50.1, 100, false)).toEqual(cues);
    expect(crossedSoundCues(cues, 50.1, 50.2, 100, false)).toEqual([]);
    expect(crossedSoundCues(cues, 0, 70, 100, false)).toEqual([]);
    expect(crossedSoundCues(cues, 70, 20, 100, false)).toEqual([]);
    expect(crossedSoundCues(cues, 0, 1, Number.NaN, false)).toEqual([]);
  });
  it("keeps the last twelve seconds of the ending free of effects", () => {
    const cues = [{ id: 0, kind: "water" as const, progress: 0.8 }];
    expect(crossedSoundCues(cues, 31.9, 32.1, 40, true)).toEqual([]);
    expect(crossedSoundCues(cues, 79.9, 80.1, 100, true)).toEqual(cues);
  });
  it("ducks beneath speech and fades music to silence at completion", () => {
    expect(soundscapeGain(true)).toBe(0.035);
    expect(soundscapeGain(false)).toBe(0.16);
    expect(soundscapeGain(false, 0)).toBe(0);
  });
  it("plays model-selected audible anchors without modifying prose or firing invented anchors", () => {
    const text =
      "Он раскрыл тяжёлую книгу. Страницы зашелестели под пальцами. Потом он долго рассматривал рисунок леса и рассказывал о нём другу.";
    expect(
      sceneSoundCues(text, "", [
        { kind: "pages", anchor: "Страницы зашелестели" },
        { kind: "owl", anchor: "Сова ухнула" },
      ]).map((cue) => cue.kind),
    ).toEqual(["pages"]);
    expect(sceneSoundCues(text, "", [])).toEqual([]);
  });
});
