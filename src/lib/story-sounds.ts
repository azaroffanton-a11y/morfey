import { z } from "zod";

// Browser-safe catalog; actual recordings stay in AudioDirector's asset map.
export const STORY_SOUNDS = [
  "chime",
  "click",
  "wind",
  "water",
  "steps",
  "door",
  "pages",
  "bell",
  "owl",
  "purr",
  "fire",
  "twig",
  "splash",
  "rain",
  "birds",
  "clock",
  "cloth",
  "knock",
  "wings",
  "sparkle",
] as const;
export type StorySound = (typeof STORY_SOUNDS)[number];
export const soundAnchorSchema = z.object({
  kind: z.enum(STORY_SOUNDS),
  anchor: z.string().trim().min(4).max(180),
});
export type SoundAnchor = z.infer<typeof soundAnchorSchema>;
export const extractedSoundsSchema = z
  .array(
    z.object({
      scene: z.number().int().min(0).max(7),
      cues: z.array(soundAnchorSchema).max(3),
    }),
  )
  .max(8);

export function groundedSoundAnchors(text: string, anchors: SoundAnchor[]) {
  const found: SoundAnchor[] = [];
  for (const cue of anchors) {
    const at = text.indexOf(cue.anchor);
    if (at < 0 || found.some((entry) => entry.kind === cue.kind || entry.anchor === cue.anchor))
      continue;
    const sentence = text.slice(Math.max(0, text.lastIndexOf(".", at) + 1), at + cue.anchor.length);
    if (cue.kind === "sparkle" || cue.kind === "chime") {
      // A visible glow is not a sound. Require audible evidence in the anchor
      // itself so a nearby unrelated noise cannot turn silent magic into chimes.
      if (
        !/(?:звен|звон|звяк|дзинь|динь|зазвуч|звучал|послыш|раздался звук)/iu.test(cue.anchor) ||
        /(?:беззвуч|бесшум)/iu.test(sentence)
      )
        continue;
    }
    if (
      /(?:\b|\s)(?:не|никогда)\s+[^.!?]{0,35}(?:звуч|слыш|щёлк|щелк|звен|скрип|шелест|плес|шаг|ух|трещ|мурл)/iu.test(
        sentence,
      )
    )
      continue;
    found.push(cue);
    if (found.length === 3) break;
  }
  return found;
}
