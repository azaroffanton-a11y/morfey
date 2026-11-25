import { groundedSoundAnchors, type SoundAnchor, type StorySound } from "./story-sounds";
export type { StorySound } from "./story-sounds";
export type SoundCue = { id: number; kind: StorySound; progress: number };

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
  if (anchors) {
    const cues: SoundCue[] = [];
    const ordered = groundedSoundAnchors(text, anchors).sort(
      (a, b) => text.indexOf(a.anchor) - text.indexOf(b.anchor),
    );
    for (const cue of ordered) {
      const progress =
        (weight(prefix) + weight(text.slice(0, text.indexOf(cue.anchor) + cue.anchor.length))) /
        total;
      if (progress > 0.86 || cues.some((previous) => Math.abs(previous.progress - progress) < 0.1))
        continue;
      cues.push({ id: cues.length, kind: cue.kind, progress });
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
  return cues.filter((cue) => {
    const time = cue.progress * duration;
    return time > previous && time <= current && (!finalScene || time < duration - 12);
  });
}

export function soundscapeGain(speaking: boolean, ending = 1) {
  return (speaking ? 0.035 : 0.16) * Math.max(0, Math.min(1, ending));
}
