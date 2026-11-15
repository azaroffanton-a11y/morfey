import space from "@/assets/story-meteor.jpg";
import forest from "@/assets/story-dragon.jpg";
import moon from "@/assets/story-moon.jpg";
import castle from "@/assets/story-castle.jpg";
import sea from "@/assets/story-sea.jpg";
import type { ArtKey } from "./types";

export const ART: Record<ArtKey, string> = { space, forest, moon, castle, sea };
export const ART_KEYS: ArtKey[] = ["space", "forest", "moon", "castle", "sea"];

/** Single art direction for every illustration (existing and future generated ones). */
export const ART_STYLE_PROMPT =
  "Muted gouache storybook illustration on textured paper, slate-navy starry night, soft warm moonlight glow, quiet dreamy children's picture book style, gentle muted palette, no text";
