import { groundedSoundAnchors, type SoundAnchor, type StorySound } from "./story-sounds";
export type { StorySound } from "./story-sounds";
import { speechTokens, spokenIndex, type SpokenWord } from "./spoken-words";
// `progress` is the phrase-level position; `word` pins the cue to an exact spoken word
// when the recording carries timings. `time` is filled once the real duration is known.
export type SoundCue = {
  id: number;
  kind: StorySound;
  progress: number;
  count?: number;
  when?: "at" | "after";
  word?: { token: string; index: number; total: number };
  time?: number;
};
export type SpokenScene = { words: SpokenWord[]; lead: number };
// Cues closer than this share of a scene are thinned: a dense passage keeps its first sound.
export const CUE_SPACING = 0.03;

const sounds: { kind: StorySound; pattern: RegExp }[] = [
  { kind: "click", pattern: /(?:щёлк|щелк|клац|повернул[аи]?\s+ключ|провернул[аи]?\s+ключ)/iu },
  { kind: "chime", pattern: /(?:зазвен|звяк|прозвен|перезвон)/iu },
  { kind: "water", pattern: /(?:зажурч|журча|заплеск|плеснул|бульк)/iu },
  {
    kind: "wind",
    pattern:
      /(?:поду[лв]|зашелест|шелестел|зашурш).*?(?:ветер|ветерок|листв)|(?:ветер|ветерок).*?(?:поду[лв]|шелест|шурш)/iu,
  },
  { kind: "steps", pattern: /(?:зашагал|затопал|послышались\s+(?:тихие\s+)?шаги)/iu },
  {
    kind: "door",
    pattern:
      /(?:скрипнул|заскрипел)[аио]?\s+(?:деревянн\S*\s+)?двер|двер\S*\s+(?:тихо\s+)?(?:скрипнул|заскрипел)/iu,
  },
  {
    kind: "pages",
    pattern: /(?:перелист|перевернул)\S*\s+(?:страниц|лист)|(?:зашелест|зашурш)\S*\s+страниц/iu,
  },
  {
    kind: "bell",
    pattern: /(?:колокол|колокольчик)\S*\s+(?:зазвен|прозвен)|(?:зазвен|прозвен)\S*\s+колокол/iu,
  },
  { kind: "owl", pattern: /сов\S*\s+(?:ухнул|заухал)|(?:ухнул|заухал)\S*\s+сов/iu },
  { kind: "purr", pattern: /(?:замурлык|мурлыкнул|замурч)/iu },
  {
    kind: "fire",
    pattern:
      /(?:затрещ|потрескив)\S*\s+(?:огонь|костёр|костер|полень)|(?:огонь|костёр|костер|полень)\S*\s+(?:тихо\s+)?(?:затрещ|потрескив)/iu,
  },
  {
    kind: "twig",
    pattern: /(?:хрустнул|треснул)\S*\s+(?:веточ|ветк)|(?:веточ|ветк)\S*\s+(?:хрустнул|треснул)/iu,
  },
  { kind: "splash", pattern: /(?:всплеск|плюхнул|плеснул)/iu },
  {
    kind: "rain",
    pattern: /(?:застучал|зашумел)\S*\s+дожд|дожд\S*\s+(?:тихо\s+)?(?:застучал|зашумел)/iu,
  },
  { kind: "birds", pattern: /(?:зачирик|защебет|чирикнул)/iu },
  { kind: "clock", pattern: /(?:час\S*\s+(?:затикал|тикал)|(?:затикал|тикал)\S*\s+час)/iu },
  { kind: "cloth", pattern: /(?:зашурш|зашелест)\S*\s+(?:плащ|ткан|рукав)/iu },
  { kind: "knock", pattern: /(?:постучал|стукнул)\S*\s+(?:в\s+двер|по\s+дерев)/iu },
  { kind: "wings", pattern: /(?:взмахнул|захлопал)\S*\s+крыл/iu },
  {
    kind: "sparkle",
    pattern: /(?:волшебн\S*|серебрист\S*)\s+(?:пыл\S*|искр\S*)\s+(?:зазвен|запел)/iu,
  },
];

// No prose tags or model requests. These are sparse approximate cues, not word alignment.
// Weight punctuation, then map to the real scene audio duration, including its spoken title.
export function sceneSoundCues(text: string, prefix = "", anchors?: SoundAnchor[]): SoundCue[] {
  const sentences = text.match(/[^.!?…]+[.!?…]*|\S.+$/gu) ?? [];
  const weight = (value: string) =>
    (value.match(/\S+/gu)?.length ?? 0) + (value.match(/[,;:—.!?…]/gu)?.length ?? 0) * 0.55;
  const total = weight(prefix) + weight(text);
  if (total <= 0) return [];
  if (anchors?.length) {
    const cues: SoundCue[] = [];
    const lead = speechTokens(prefix).length;
    const spokenTotal = lead + speechTokens(text).length;
    const ordered = groundedSoundAnchors(text, anchors).sort(
      (a, b) => text.indexOf(a.anchor) - text.indexOf(b.anchor),
    );
    for (const cue of ordered) {
      const from = text.indexOf(cue.anchor);
      const at = cue.when === "at";
      const upTo = text.slice(0, at ? from : from + cue.anchor.length);
      const progress = (weight(prefix) + weight(upTo)) / total;
      if (cues.some((previous) => Math.abs(previous.progress - progress) < CUE_SPACING)) continue;
      const tokens = speechTokens(text.slice(0, from + cue.anchor.length));
      const first = speechTokens(text.slice(0, from)).length;
      const index = at ? first : tokens.length - 1;
      const token = at ? speechTokens(cue.anchor)[0] : tokens.at(-1);
      cues.push({
        id: cues.length,
        kind: cue.kind,
        progress,
        ...(cue.count && cue.count > 1 ? { count: cue.count } : {}),
        ...(at ? { when: "at" as const } : {}),
        ...(token && index >= 0 ? { word: { token, index: lead + index, total: spokenTotal } } : {}),
      });
    }
    return cues;
  }
  let before = weight(prefix);
  const cues: SoundCue[] = [];
  for (const sentence of sentences) {
    const negated =
      /(?:не|никогда\s+не)\s+(?:щёлк|щелк|зазвен|поду|зажурч|зашаг|затоп|плес|бульк)/iu.test(
        sentence,
      );
    const found = negated ? undefined : sounds.find((sound) => sound.pattern.test(sentence));
    if (found && cues.length < 2) {
      const match = found.pattern.exec(sentence);
      if (match) {
        const progress = Math.min(
          0.86,
          (before + weight(sentence.slice(0, match.index + match[0].length))) / total,
        );
        if (
          !cues.some((cue) => cue.kind === found.kind || Math.abs(cue.progress - progress) < 0.12)
        )
          cues.push({ id: cues.length, kind: found.kind, progress });
      }
    }
    before += weight(sentence);
  }
  return cues;
}

// Place cues on the recording's own clock: exact word boundaries when timings exist,
// the phrase-level share of the scene otherwise. Never presented as word-accurate then.
// `unspokenLead` is the number of title words the cues counted but the recording omits.
export function timedSoundCues(
  cues: SoundCue[],
  duration: number,
  spoken?: SpokenScene,
  unspokenLead = 0,
) {
  if (!Number.isFinite(duration) || duration <= 0) return [];
  return cues.map((cue) => {
    let time = cue.progress * duration;
    if (spoken?.words.length && cue.word) {
      const word =
        spoken.words[
          spokenIndex(
            spoken.words,
            cue.word.token,
            Math.max(0, cue.word.index - unspokenLead),
            Math.max(1, cue.word.total - unspokenLead),
          )
        ];
      if (word) time = (cue.when === "at" ? word[1] : word[2] + 60) / 1000 - spoken.lead;
    }
    return { ...cue, time: Math.min(duration, Math.max(0, time)) };
  });
}

export function crossedSoundCues(
  cues: SoundCue[],
  previous: number,
  current: number,
  duration: number,
  finalScene: boolean,
): SoundCue[] {
  if (!Number.isFinite(duration) || duration <= 0 || current <= previous) return [];
  // Never burst skipped cues after seeking or play effects over the last quiet words.
  if (current - previous > 1.5) return [];
  // Protect the real ending: the farewell of the story, and the last breath of any scene.
  const guard = finalScene ? 12 : 0.6;
  return cues.filter((cue) => {
    const time = cue.time ?? cue.progress * duration;
    return time > previous && time <= current && time < duration - guard;
  });
}

// Music under the voice, in a real pause between phrases, and with no narration at all.
export function soundscapeGain(speaking: boolean, ending = 1, breath = false) {
  return (speaking ? (breath ? 0.08 : 0.035) : 0.16) * Math.max(0, Math.min(1, ending));
}
