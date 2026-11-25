import type { KnowledgeTag } from "./knowledge";
import type { SoundAnchor } from "./story-sounds";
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

export interface Character {
  id: string;
  name: string;
  kind: string;
  description: string;
  speechStyle: string; // уникальный речевой код
  sprite?: number | undefined; // 0..3 quadrant of friends.jpg, -1 = child
  voice: { pitch: number; rate: number };
  firstStoryId: string;
  lastStoryId: string;
  appearances: number;
}

export interface Location {
  id: string;
  name: string;
  description: string;
  art: ArtKey;
  storyIds: string[];
  links: string[]; // story-confirmed connections, never generation order
}

export interface Artifact {
  id: string;
  name: string;
  description: string;
  icon: string; // lucide key
  foundInStoryId: string;
  usedInStoryIds: string[];
}

export interface StoryScene {
  title: string;
  text: string;
  art: ArtKey;
  sfx: string; // e.g. "wind", "chime", "steps", "water", "magic", "laugh"
  soundCues?: SoundAnchor[] | undefined;
}

export interface Story {
  id: string;
  title: string;
  summary: string;
  genre: string;
  mood: "calm" | "mystery" | "funny" | "adventure" | "wonder";
  createdAt: string;
  scenes: StoryScene[];
  characterIds: string[];
  locationId: string;
  artifactIds: string[];
  favorite?: boolean | undefined;
}

export interface WorldMemory {
  storyId: string;
  note: string; // незакрытые нити, обещания, загадки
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
  characters: Character[];
  locations: Location[];
  artifacts: Artifact[];
  memory: WorldMemory[];
  lastGeneratedAt: string | null;
  job: GenerationJob | null;
}
