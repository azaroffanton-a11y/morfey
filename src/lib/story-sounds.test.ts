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
  it("has a recording for every catalog sound and every surrounding", () => {
    expect(STORY_SOUNDS.length).toBeGreaterThanOrEqual(110);
    for (const kind of STORY_SOUNDS) expect(SOUND_ASSETS[kind].length, kind).toBeGreaterThan(0);
    for (const place of STORY_AMBIENCES)
      expect(AMBIENCE_ASSETS[place]?.period, place).toBeGreaterThan(1);
    const recordings = STORY_SOUNDS.reduce((sum, kind) => sum + SOUND_ASSETS[kind].length, 0);
    expect(recordings).toBeGreaterThanOrEqual(300);
    expect(STORY_AMBIENCES.length).toBeGreaterThanOrEqual(15);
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
  it("keeps a sound whose sentence only contains an unrelated negation", () => {
    expect(
      groundedSoundAnchors("Он не удержался и постучал по трубе.", [
        { kind: "knock_metal", anchor: "постучал по трубе" },
      ]),
    ).toHaveLength(1);
    expect(
      groundedSoundAnchors("Он не постучал по трубе.", [
        { kind: "knock_metal", anchor: "не постучал по трубе" },
      ]),
    ).toEqual([]);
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
  it("never scores what a hero only says, and keeps the narrator's remark inside the line", () => {
    const text =
      "Он кивнул.\n\n— Включай мотор, — сказал механик и захлопнул люк. — Включай скорее!";
    expect(
      groundedSoundAnchors(text, [
        { kind: "motor", anchor: "Включай мотор" },
        { kind: "hatch", anchor: "захлопнул люк" },
        { kind: "motor", anchor: "Включай скорее" },
      ]),
    ).toEqual([{ kind: "hatch", anchor: "захлопнул люк" }]);
  });
  it("keeps a repeat count only when the sentence states it", () => {
    expect(
      groundedSoundAnchors("Он постучал ногтем по краю. Потом трижды стукнул по трубе.", [
        { kind: "knock", anchor: "постучал ногтем по краю", count: 3 },
        { kind: "knock_metal", anchor: "трижды стукнул по трубе", count: 3 },
      ]),
    ).toEqual([
      { kind: "knock", anchor: "постучал ногтем по краю" },
      { kind: "knock_metal", anchor: "трижды стукнул по трубе", count: 3 },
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
