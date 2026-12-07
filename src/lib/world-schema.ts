import { z } from "zod";
import { knowledgeTagSchema } from "./knowledge";
import { ambienceSchema, storedSoundCuesSchema } from "./story-sounds";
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
  conflictType: z.string().optional(),
  genre: z.string(),
  mood: z.enum(["calm", "mystery", "funny", "adventure", "wonder"]),
  art,
  scenes: z
    .array(
      z.object({
        title: z.string(),
        text: z.string(),
        sfx: z.string(),
        soundCues: storedSoundCuesSchema.optional(),
        ambience: ambienceSchema.optional().catch(undefined),
        mood: z
          .enum(["calm", "mystery", "funny", "adventure", "wonder"])
          .optional()
          .catch(undefined),
      }),
    )
    .min(6)
    .max(8),
});
export const worldSchema = z.object({
  child: childSchema,
  voice: voiceSchema,
  // Tags of retired categories may remain stored; they are ignored, never rejected.
  knowledge: z
    .array(z.unknown())
    .transform((items) =>
      items.flatMap((item) => {
        const tag = knowledgeTagSchema.safeParse(item);
        return tag.success ? [tag.data] : [];
      }),
    )
    .optional(),
  onboardingComplete: z.boolean().optional(),
  stories: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      summary: z.string(),
      conflictType: z.string().optional(),
      genre: z.string(),
      mood: generatedSchema.shape.mood,
      createdAt: z.string(),
      scenes: z.array(
        z.object({
          title: z.string(),
          text: z.string(),
          art,
          sfx: z.string(),
          soundCues: storedSoundCuesSchema.optional(),
          ambience: ambienceSchema.optional().catch(undefined),
          mood: generatedSchema.shape.mood.optional().catch(undefined),
        }),
      ),
      favorite: z.boolean().optional(),
    }),
  ),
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
