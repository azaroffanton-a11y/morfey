export type StorySound = "chime" | "click" | "wind" | "water" | "steps";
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
];

// No prose tags or model requests. These are sparse approximate cues, not word alignment.
// Weight punctuation, then map to the real scene audio duration, including its spoken title.
export function sceneSoundCues(text: string, prefix = ""): SoundCue[] {
  const sentences = text.match(/[^.!?…]+[.!?…]*|\S.+$/gu) ?? [];
  const weight = (value: string) =>
    (value.match(/\S+/gu)?.length ?? 0) + (value.match(/[,;:—.!?…]/gu)?.length ?? 0) * 0.55;
  const total = weight(prefix) + weight(text);
  if (total <= 0) return [];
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
  return (speaking ? 0.025 : 0.065) * Math.max(0, Math.min(1, ending));
}
