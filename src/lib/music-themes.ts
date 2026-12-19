import bed from "@/assets/sphere-bed.asset.json";
import mystery from "@/assets/sphere-music-mystery.asset.json";
import adventure from "@/assets/sphere-music-adventure.asset.json";
import { localSound } from "./local-sound";
import type { Story } from "./types";

export const MUSIC_CROSSFADE_SECONDS = 2.8;
// Original, quiet instrumental beds. The calm theme remains the familiar Sphere
// identity; adventures and mysteries use separate recordings, not filter aliases.
export const MUSIC_THEMES = {
  calm: { url: localSound(bed), period: null },
  wonder: { url: localSound(bed), period: null },
  mystery: { url: localSound(mystery), period: 18 },
  funny: { url: localSound(adventure), period: 18 },
  adventure: { url: localSound(adventure), period: 18 },
} satisfies Record<Story["mood"], { url: string; period: number | null }>;
