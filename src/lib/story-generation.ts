import type { SoundAnchor } from "./story-sounds";
export type GeneratedStory = {
  title: string;
  summary: string;
  genre: string;
  mood: "calm" | "mystery" | "funny" | "adventure" | "wonder";
  art: "space" | "forest" | "moon" | "castle" | "sea";
  scenes: { title: string; text: string; sfx: string; soundCues?: SoundAnchor[] | undefined }[];
  returningCharacterIds: string[];
  newCharacters: { name: string; kind: string; description: string; speechStyle: string }[];
  location: { existingId?: string | undefined; name: string; description: string };
  linkedLocationIds?: string[] | undefined;
  usedArtifactIds: string[];
  newArtifact: { name: string; description: string; icon: string } | null;
  openThread: string;
  resolvedThreadStoryIds?: string[] | undefined;
};
