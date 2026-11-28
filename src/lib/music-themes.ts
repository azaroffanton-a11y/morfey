import bed from "@/assets/sphere-bed.asset.json";
import mystery from "@/assets/sphere-music-mystery.asset.json";
import adventure from "@/assets/sphere-music-adventure.asset.json";
import type { Story } from "./types";

export const MUSIC_CROSSFADE_SECONDS = 2.8;
// Original, quiet instrumental beds. The calm theme remains the familiar Sphere
// identity; adventures and mysteries use separate recordings, not filter aliases.
export const MUSIC_THEMES = {
  calm: { url: bed.url, period: null },
  wonder: { url: bed.url, period: null },
  mystery: { url: mystery.url, period: 18 },
  funny: { url: adventure.url, period: 18 },
  adventure: { url: adventure.url, period: 18 },
} satisfies Record<Story["mood"], { url: string; period: number | null }>;
