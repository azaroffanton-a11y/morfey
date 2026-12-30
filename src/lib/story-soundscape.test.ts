import { describe, expect, it } from "vitest";
import {
  ambienceGain,
  MIX,
  OUTRO_MS,
  outroFade,
  breathDepth,
  crossedSoundCues,
  sceneSoundCues,
  soundscapeGain,
  timedSoundCues,
} from "./story-soundscape";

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
  it("keeps a standalone ringing word on the replaced chime effect", () => {
    expect(sceneSoundCues("Внутри зазвенело.").map((cue) => cue.kind)).toEqual(["chime"]);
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
  it("lets the music linger about seven seconds after the last word and ease to silence", () => {
    expect(OUTRO_MS).toBe(7000);
    // Opens no louder than music in a pause between phrases, then only falls.
    expect(soundscapeGain(false, outroFade(OUTRO_MS))).toBeCloseTo(MIX.musicInPause);
    expect(outroFade(3500)).toBeLessThan(outroFade(7000));
    expect(outroFade(3500)).toBeGreaterThan(0);
    expect(outroFade(0)).toBe(0);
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
  it("opens the beds only in a real pause, more in a longer one, and closes before the next word", () => {
    const gaps = [
      { from: 10, to: 10.7 },
      { from: 20, to: 21.2 },
    ];
    expect(breathDepth(gaps, 5)).toBe(0);
    expect(breathDepth(gaps, 10.05)).toBe(0);
    expect(breathDepth(gaps, 10.3)).toBeLessThan(breathDepth(gaps, 20.5));
    expect(breathDepth(gaps, 20.5)).toBe(1);
    expect(breathDepth(gaps, 21.1)).toBe(0);
  });
  it("keeps music and surrounding below the voice and lets both rise in a pause", () => {
    expect(soundscapeGain(true, 1, 1)).toBeGreaterThan(soundscapeGain(true));
    expect(soundscapeGain(true, 1, 1)).toBeLessThan(soundscapeGain(false));
    expect(ambienceGain(true)).toBeLessThan(ambienceGain(true, 1, 1));
    expect(ambienceGain(true, 1, 1)).toBeLessThanOrEqual(ambienceGain(false));
    expect(ambienceGain(true, 0)).toBe(0);
  });
  it("moves an answering sound into the pause that closes its phrase, not a continuous one", () => {
    const text = "Он повернул ключ в замке. Дверь открылась.";
    const spoken = {
      lead: 0,
      words: [
        ["Он", 0, 200],
        ["повернул", 250, 700],
        ["ключ", 750, 1000],
        ["в", 1050, 1100],
        ["замке", 1150, 1500],
        ["Дверь", 2500, 2800],
        ["открылась", 2850, 3400],
      ] as [string, number, number][],
    };
    const [after] = timedSoundCues(
      sceneSoundCues(text, "", [{ kind: "click", anchor: "повернул ключ" }]),
      3.4,
      spoken,
    );
    expect(after?.time).toBeCloseTo(1.56, 2);
    const [during] = timedSoundCues(
      sceneSoundCues(text, "", [{ kind: "click", anchor: "повернул ключ", when: "at" }]),
      3.4,
      spoken,
    );
    expect(during?.time).toBeCloseTo(0.25, 2);
  });
});
