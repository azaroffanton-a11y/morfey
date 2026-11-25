import { z } from "zod";
import { knowledgeTagSchema } from "./knowledge";
import { soundAnchorSchema } from "./story-sounds";
const art = z.enum(["space", "forest", "moon", "castle", "sea"]);
export const childSchema = z.object({
  name: z.string().trim().min(1).max(30),
  age: z.number().min(2).max(12),
  character: z.string().max(300),
  hobbies: z.string().max(300),
  favorites: z.string().max(300),
  dream: z.string().max(300).optional(),
  habits: z.string().max(300).optional(),
  comfort: z.string().max(300).optional(),
  growth: z.string().max(300).optional(),
  photo: z.string().max(500000).optional(),
});
export const voiceSchema = z.object({
  recordingUrl: z.string().max(12000000).optional(),
  durationSec: z.number().optional(),
  status: z.enum(["none", "recorded", "cloning", "cloned"]),
  recordedAt: z.string().optional(),
});
export const generatedSchema = z.object({
  title: z.string(),
  summary: z.string(),
  genre: z.string(),
  mood: z.enum(["calm", "mystery", "funny", "adventure", "wonder"]),
  art,
  scenes: z
    .array(
      z.object({
        title: z.string(),
        text: z.string(),
        sfx: z.string(),
        soundCues: z.array(soundAnchorSchema).max(3).optional(),
      }),
    )
    .min(6)
    .max(8),
  returningCharacterIds: z.array(z.string()),
  newCharacters: z.array(
    z.object({
      name: z.string(),
      kind: z.string(),
      description: z.string(),
      speechStyle: z.string(),
    }),
  ),
  location: z.object({
    existingId: z.string().optional(),
    name: z.string(),
    description: z.string(),
  }),
  linkedLocationIds: z.array(z.string()).optional(),
  usedArtifactIds: z.array(z.string()),
  newArtifact: z.object({ name: z.string(), description: z.string(), icon: z.string() }).nullable(),
  openThread: z.string(),
  resolvedThreadStoryIds: z.array(z.string()).optional(),
});
export const worldSchema = z.object({
  child: childSchema,
  voice: voiceSchema,
  knowledge: z.array(knowledgeTagSchema).optional(),
  onboardingComplete: z.boolean().optional(),
  stories: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      summary: z.string(),
      genre: z.string(),
      mood: generatedSchema.shape.mood,
      createdAt: z.string(),
      scenes: z.array(
        z.object({
          title: z.string(),
          text: z.string(),
          art,
          sfx: z.string(),
          soundCues: z.array(soundAnchorSchema).max(3).optional(),
        }),
      ),
      characterIds: z.array(z.string()),
      locationId: z.string(),
      artifactIds: z.array(z.string()),
      favorite: z.boolean().optional(),
    }),
  ),
  characters: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      kind: z.string(),
      description: z.string(),
      speechStyle: z.string(),
      sprite: z.number().optional(),
      voice: z.object({ pitch: z.number(), rate: z.number() }),
      firstStoryId: z.string(),
      lastStoryId: z.string(),
      appearances: z.number(),
    }),
  ),
  locations: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      description: z.string(),
      art,
      storyIds: z.array(z.string()),
      links: z.array(z.string()),
    }),
  ),
  artifacts: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      description: z.string(),
      icon: z.string(),
      foundInStoryId: z.string(),
      usedInStoryIds: z.array(z.string()),
    }),
  ),
  memory: z.array(z.object({ storyId: z.string(), note: z.string() })),
  lastGeneratedAt: z.string().nullable(),
  job: z
    .object({
      id: z.string(),
      status: z.enum(["running", "done", "error"]),
      startedAt: z.string(),
      error: z.string().optional(),
    })
    .nullable(),
});
