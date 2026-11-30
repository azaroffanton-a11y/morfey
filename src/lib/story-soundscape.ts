import { groundedSoundAnchors, type SoundAnchor, type StorySound } from "./story-sounds";
export type { StorySound } from "./story-sounds";
import { speechGaps, speechTokens, spokenIndex, type SpokenWord } from "./spoken-words";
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
        ...(token && index >= 0
          ? { word: { token, index: lead + index, total: spokenTotal } }
          : {}),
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
  let pauses: { from: number; to: number }[] | undefined;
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
      if (word) {
        time = (cue.when === "at" ? word[1] : word[2] + 60) / 1000 - spoken.lead;
        // A sound that answers an action waits for the pause that closes its phrase when
        // that pause is a word or two away, instead of covering those words.
        if (cue.when !== "at") {
          pauses ??= speechGaps(spoken.words, spoken.lead, 0.45);
          const from = time;
          const pause = pauses.find((gap) => gap.from >= from - 0.07 && gap.from - from <= 0.7);
          if (pause) time = pause.from + 0.06;
        }
      }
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

// One mix for the whole story. The voice leads; an effect owns the pause it sounds in;
// the surrounding and the music sit under the words and open only in real pauses.
export const MIX = {
  musicUnderVoice: 0.035,
  musicInPause: 0.11,
  musicAlone: 0.16,
  // At AMBIENCE_REFERENCE_LUFS; each place is trimmed to that loudness first.
  ambienceUnderVoice: 0.16,
  ambienceOpen: 0.3,
  // Pauses shorter than this stay ducked: opening and closing would sound like pumping.
  pause: 0.55,
  // An effect keeps the beds down this long, so the pause is its own.
  effectHold: 0.9,
} as const;
const unit = (value: number) => Math.max(0, Math.min(1, value));
const depth = (breath: boolean | number) => (typeof breath === "number" ? unit(breath) : +breath);

// After the last word the beds stay: they open to their in-pause level and ease to silence,
// so the story ends like a lullaby instead of a cut.
export const OUTRO_MS = 7000;
export function outroFade(leftMs: number) {
  const left = unit(leftMs / OUTRO_MS);
  return (MIX.musicInPause / MIX.musicAlone) * left ** 1.5;
}

// Music under the voice, in a real pause between phrases, and with no narration at all.
export function soundscapeGain(speaking: boolean, ending = 1, breath: boolean | number = false) {
  const under = MIX.musicUnderVoice + (MIX.musicInPause - MIX.musicUnderVoice) * depth(breath);
  return (speaking ? under : MIX.musicAlone) * unit(ending);
}

export function ambienceGain(speaking: boolean, ending = 1, breath: boolean | number = false) {
  const under =
    MIX.ambienceUnderVoice + (MIX.ambienceOpen - MIX.ambienceUnderVoice) * depth(breath);
  return (speaking ? under : MIX.ambienceOpen) * unit(ending);
}

// How far the beds may open at this moment of the recording: nothing outside a real pause,
// a little in a short one, fully in a long one, and closed again before the next word.
export function breathDepth(gaps: { from: number; to: number }[], elapsed: number) {
  const gap = gaps.find((entry) => elapsed > entry.from + 0.1 && elapsed < entry.to - 0.22);
  if (!gap) return 0;
  return Math.max(0.35, unit((gap.to - gap.from - MIX.pause) / 0.5));
}
