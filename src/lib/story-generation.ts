import type { SoundAnchor, StoryAmbience } from "./story-sounds";
export type GeneratedStory = {
  title: string;
  summary: string;
  conflictType?: string | undefined;
  genre: string;
  mood: "calm" | "mystery" | "funny" | "adventure" | "wonder";
  art: "space" | "forest" | "moon" | "castle" | "sea";
  scenes: {
    title: string;
    text: string;
    sfx: string;
    soundCues?: SoundAnchor[] | undefined;
    ambience?: StoryAmbience | undefined;
  }[];
};
