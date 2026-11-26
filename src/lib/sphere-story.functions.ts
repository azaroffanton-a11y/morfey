import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  narrationSchema,
  playbackSchema,
  storyRequestSchema,
  waitingSpeechSchema,
} from "./sphere-story";

export const loadSphereStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { readSphereRequest } = await import("./sphere-story.server");
    return readSphereRequest(context);
  });
export const startSphereStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(storyRequestSchema)
  .handler(async ({ context, data }) => {
    const { runSphereStory } = await import("./sphere-story.server");
    return runSphereStory(context, data.requestId);
  });
export const getWaitingSpeech = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(waitingSpeechSchema)
  .handler(async ({ context, data }) => {
    const { waitingSpeech } = await import("./sphere-story.server");
    return waitingSpeech(context, data.requestId, data.index);
  });
export const getNarrationSegment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(narrationSchema)
  .handler(async ({ context, data }) => {
    const { narrationSegment } = await import("./sphere-story.server");
    return narrationSegment(context, data.storyId, data.scene);
  });
export const saveSpherePlayback = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(playbackSchema)
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("sphere_story_requests")
      .update({
        scene: data.scene,
        elapsed: data.elapsed,
        finished: data.finished,
        ...(data.finished && data.playbackOutcome
          ? { playback_outcome: data.playbackOutcome }
          : {}),
      })
      .eq("user_id", context.userId)
      .eq("story_id", data.storyId);
    if (error) throw new Error("Не удалось сохранить место прослушивания.");
    return { ok: true };
  });
