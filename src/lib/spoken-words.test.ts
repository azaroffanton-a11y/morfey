import { describe, expect, it } from "vitest";
import {
  readSpokenWords,
  speechGaps,
  spokenIndex,
  spokenStartsWith,
  withSpokenWords,
  type SpokenWord,
} from "./spoken-words";
import { sceneSoundCues, timedSoundCues, crossedSoundCues } from "./story-soundscape";
import { sphereSpeechText } from "./voice-delivery";

const words: SpokenWord[] = [
  ["мальчик", 197, 673],
  ["три", 673, 894],
  ["раза", 894, 1184],
  ["постучал", 1184, 1683],
  ["по", 1683, 1823],
  ["медному", 1823, 2241],
  ["вентилю", 2241, 2798],
  ["и", 3592, 3720],
  ["вдруг", 3720, 4034],
  ["внутри", 4034, 4394],
  ["зазвенело", 4394, 5090],
];
const text = "Мальчик три раза постучал по медному вентилю. И вдруг внутри зазвенело.";

describe("word timings inside the recording", () => {
  it("round-trips timings as metadata and leaves the audio bytes intact", () => {
    const audio = Uint8Array.from([0xff, 0xfb, 0x90, 0x00, 1, 2, 3]);
    const tagged = withSpokenWords(audio, words);
    expect(readSpokenWords(tagged.buffer)).toEqual(words);
    expect([...tagged.subarray(tagged.length - audio.length)]).toEqual([...audio]);
    // A second tagging replaces the tag instead of stacking two.
    expect(withSpokenWords(tagged, words)).toHaveLength(tagged.length);
  });
  it("reads no timings from an older untagged or damaged recording", () => {
    expect(readSpokenWords(Uint8Array.from([0xff, 0xfb, 1, 2]).buffer)).toEqual([]);
    expect(readSpokenWords(Uint8Array.from([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 9]).buffer)).toEqual(
      [],
    );
  });
  it("finds the spoken word even when the provider's word count differs slightly", () => {
    expect(spokenIndex(words, "вентилю", 6, 11)).toBe(6);
    expect(spokenIndex(words, "Зазвенело", 12, 13)).toBe(10);
    expect(spokenIndex([], "слово", 0, 1)).toBe(-1);
  });
  it("reports only real pauses between words", () => {
    expect(speechGaps(words, 0.1)).toEqual([{ from: 2.698, to: 3.492 }]);
  });
});

describe("sounds on the recording's own clock", () => {
  const cues = sceneSoundCues(text, "", [
    { kind: "knock_metal", anchor: "три раза постучал по медному вентилю", count: 3 },
    { kind: "ring", anchor: "внутри зазвенело", when: "at" },
  ]);
  it("answers a counted action right after its last word, as one sequence", () => {
    const [knock, ring] = timedSoundCues(cues, 6, { words, lead: 0.1 });
    expect(knock).toMatchObject({ kind: "knock_metal", count: 3 });
    expect(knock?.time).toBeCloseTo(2.758, 3);
    // "at" starts together with the first word of the quote.
    expect(ring?.time).toBeCloseTo(3.934, 3);
  });
  it("places sounds identically when the recording no longer opens with the title", () => {
    const title = "Тайна медного вентиля.";
    const titled = sceneSoundCues(text, title, [
      { kind: "knock_metal", anchor: "три раза постучал по медному вентилю", count: 3 },
      { kind: "ring", anchor: "внутри зазвенело", when: "at" },
    ]);
    expect(spokenStartsWith(words, title)).toBe(false);
    const [knock, ring] = timedSoundCues(titled, 6, { words, lead: 0.1 }, 3);
    expect(knock?.time).toBeCloseTo(2.758, 3);
    expect(ring?.time).toBeCloseTo(3.934, 3);
    expect(spokenStartsWith(words, words.map((word) => word[0]).join(" "))).toBe(true);
  });
  it("falls back to the phrase-level position without timings", () => {
    const [knock] = timedSoundCues(cues, 6);
    expect(knock?.time).toBeGreaterThan(2);
    expect(knock?.time).toBeLessThan(4.5);
  });
  it("keeps the last breath of a scene and the story's farewell free of effects", () => {
    const late = [{ id: 0, kind: "drip" as const, progress: 0.99, time: 59.7 }];
    expect(crossedSoundCues(late, 59.6, 59.8, 60, false)).toEqual([]);
    const earlier = [{ id: 0, kind: "drip" as const, progress: 0.9, time: 54 }];
    expect(crossedSoundCues(earlier, 53.9, 54.1, 60, false)).toEqual(earlier);
    expect(crossedSoundCues(earlier, 53.9, 54.1, 60, true)).toEqual([]);
  });
  it("makes room after the sentence of a counted action without changing other pauses", () => {
    const plain = sphereSpeechText(text, true);
    const directed = sphereSpeechText(text, true, undefined, [
      { anchor: "три раза постучал по медному вентилю", ms: 1240 },
    ]);
    expect(plain).toContain("sil<[320]>");
    expect(directed).toContain("sil<[1240]>");
    expect(directed.replace("sil<[1240]>", "sil<[320]>")).toBe(plain);
  });
});
