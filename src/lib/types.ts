import type { KnowledgeTag } from "./knowledge";
import type { SoundAnchor, StoryAmbience } from "./story-sounds";
export type ArtKey = "space" | "forest" | "moon" | "castle" | "sea";

export interface ChildProfile {
  name: string;
  age: number;
  character: string;
  hobbies: string;
  favorites: string;
  dream?: string | undefined;
  habits?: string | undefined;
  comfort?: string | undefined;
  growth?: string | undefined;
  photo?: string | undefined; // data URL
}

export interface VoiceProfile {
  recordingUrl?: string | undefined; // data URL
  durationSec?: number | undefined;
  status: "none" | "recorded" | "cloning" | "cloned";
  recordedAt?: string | undefined;
}

export interface StoryScene {
  title: string;
  text: string;
  art: ArtKey;
  sfx: string; // e.g. "wind", "chime", "steps", "water", "magic", "laugh"
  soundCues?: SoundAnchor[] | undefined;
  ambience?: StoryAmbience | undefined;
  mood?: "calm" | "mystery" | "funny" | "adventure" | "wonder" | undefined;
}

export interface Story {
  id: string;
  title: string;
  summary: string;
  conflictType?: string | undefined;
  genre: string;
  mood: "calm" | "mystery" | "funny" | "adventure" | "wonder";
  createdAt: string;
  scenes: StoryScene[];
  favorite?: boolean | undefined;
}

export interface GenerationJob {
  id: string;
  status: "running" | "done" | "error";
  startedAt: string;
  error?: string | undefined;
}

export interface UniverseState {
  knowledge?: KnowledgeTag[] | undefined;
  onboardingComplete?: boolean | undefined;
  child: ChildProfile;
  voice: VoiceProfile;
  stories: Story[];
  lastGeneratedAt: string | null;
  job: GenerationJob | null;
}
