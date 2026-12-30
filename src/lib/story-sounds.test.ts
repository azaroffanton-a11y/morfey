import { describe, expect, it } from "vitest";
import {
  extractedSoundsSchema,
  groundedSoundAnchors,
  MAX_SCENE_CUES,
  AMBIENCE_LOUDNESS,
  ambienceSchema,
  ambienceTrim,
  STORY_AMBIENCES,
  STORY_SOUNDS,
} from "./story-sounds";
import { AMBIENCE_ASSETS, SOUND_ASSETS } from "./sound-assets";
describe("grounded cinematic events", () => {
  it("retains a magical chime only when its exact anchor describes a sounding event", () => {
    expect(
      groundedSoundAnchors("После поворота ключа раздался тихий перезвон.", [
        { kind: "chime", anchor: "раздался тихий перезвон" },
      ]),
    ).toEqual([{ kind: "chime", anchor: "раздался тихий перезвон" }]);
  });
  it("retains only exact audible text anchors", () => {
    expect(
      groundedSoundAnchors("Дверца тихо скрипнула.", [
        { kind: "door", anchor: "Дверца тихо скрипнула" },
        { kind: "water", anchor: "Зажурчала вода" },
      ]),
    ).toEqual([{ kind: "door", anchor: "Дверца тихо скрипнула" }]);
  });
  it("has a recording for every catalog sound and every surrounding", () => {
    expect(STORY_SOUNDS.length).toBeGreaterThanOrEqual(110);
    for (const kind of STORY_SOUNDS) expect(SOUND_ASSETS[kind].length, kind).toBeGreaterThan(0);
    for (const place of STORY_AMBIENCES)
      expect(AMBIENCE_ASSETS[place]?.period, place).toBeGreaterThan(1);
    const recordings = STORY_SOUNDS.reduce((sum, kind) => sum + SOUND_ASSETS[kind].length, 0);
    expect(recordings).toBeGreaterThanOrEqual(300);
    expect(STORY_AMBIENCES.length).toBeGreaterThanOrEqual(15);
  });
  it("uses a real bell recording instead of the retired musical chime excerpt", () => {
    expect(SOUND_ASSETS.chime).toContain("/sounds/sfx-bell-02.mp3");
    expect(SOUND_ASSETS.chime).not.toContain("/sounds/sphere-chime.mp3");
  });
  it("retains new kinds only on actual scene anchors and carries scene-specific musical mood", () => {
    const score = extractedSoundsSchema.parse([
      {
        scene: 10,
        mood: "mystery",
        ambience: "space_station",
        cues: [{ kind: "beep_electronic", anchor: "Прибор тихо пискнул" }],
      },
    ]);
    expect(score[0]?.mood).toBe("mystery");
    expect(score[0]?.scene).toBe(10);
    expect(
      groundedSoundAnchors("Прибор тихо пискнул. Антенна засветилась.", score[0]?.cues ?? []),
    ).toEqual([{ kind: "beep_electronic", anchor: "Прибор тихо пискнул" }]);
  });
  it("lets an action that happens again sound again, up to the scene budget", () => {
    const text = "Он постучал по трубе. Дверь скрипнула. Он снова постучал по трубе.";
    expect(
      groundedSoundAnchors(text, [
        { kind: "knock_metal", anchor: "Он постучал по трубе" },
        { kind: "door", anchor: "Дверь скрипнула" },
        { kind: "knock_metal", anchor: "снова постучал по трубе" },
      ]).map((cue) => cue.kind),
    ).toEqual(["knock_metal", "door", "knock_metal"]);
    const many = Array.from({ length: 12 }, (_, i) => ({
      kind: "drip" as const,
      anchor: `капля номер ${i} упала`,
    }));
    expect(groundedSoundAnchors(many.map((cue) => `${cue.anchor}.`).join(" "), many)).toHaveLength(
      MAX_SCENE_CUES,
    );
  });
  it("accepts a quote that differs only in case, ё or punctuation and stores the scene's own words", () => {
    const text = "Тяжёлый люк — со скрипом — открылся. Потом стало тихо.";
    expect(
      groundedSoundAnchors(text, [{ kind: "hatch", anchor: "тяжелый люк со скрипом открылся" }]),
    ).toEqual([{ kind: "hatch", anchor: "Тяжёлый люк — со скрипом — открылся" }]);
    // Words from two different sentences or invented words never match.
    expect(
      groundedSoundAnchors(text, [
        { kind: "hatch", anchor: "открылся потом стало" },
        { kind: "hatch", anchor: "люк с грохотом открылся" },
      ]),
    ).toEqual([]);
  });
  it("keeps the score author's own judgement and sounds one place once", () => {
    const text = "Он трижды стукнул по трубе. Колокольчик зазвенел.";
    expect(
      groundedSoundAnchors(text, [
        { kind: "knock_metal", anchor: "трижды стукнул по трубе", count: 3 },
        { kind: "knock", anchor: "трижды стукнул по трубе" },
        { kind: "chime", anchor: "Колокольчик зазвенел" },
      ]),
    ).toEqual([
      { kind: "knock_metal", anchor: "трижды стукнул по трубе", count: 3 },
      { kind: "chime", anchor: "Колокольчик зазвенел" },
    ]);
  });
  it("drops one unsupported entry without silencing the rest of the score", () => {
    expect(
      extractedSoundsSchema.parse([
        {
          scene: 1,
          ambience: "volcano",
          cues: [
            { kind: "explosion", anchor: "Грохот раздался" },
            { kind: "knock_metal", anchor: "три раза постучал по вентилю", count: 3 },
            { kind: "drip", anchor: "капля упала", count: 40, when: "sometime" },
          ],
        },
        { scene: "x", cues: [] },
      ]),
    ).toEqual([
      {
        scene: 1,
        cues: [
          { kind: "knock_metal", anchor: "три раза постучал по вентилю", count: 3 },
          { kind: "drip", anchor: "капля упала" },
        ],
      },
    ]);
  });
  it("offers only steady places as a surrounding and plays them equally loud", () => {
    expect(ambienceSchema.safeParse("clock_room").success).toBe(false);
    expect(STORY_SOUNDS).toContain("clock");
    const levels = STORY_AMBIENCES.map(
      (place) => AMBIENCE_LOUDNESS[place] + 20 * Math.log10(ambienceTrim(place)),
    );
    expect(Math.max(...levels) - Math.min(...levels)).toBeLessThanOrEqual(1);
  });
});
