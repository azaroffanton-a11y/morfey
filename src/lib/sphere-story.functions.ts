import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  earlyPlaybackSchema,
  narrationSchema,
  playbackSchema,
  waitingSpeechSchema,
} from "./sphere-story";

export const loadSphereStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { readSphereRequest } = await import("./sphere-story.server");
    return readSphereRequest(context);
  });
// Only the presence of an unfinished talk reaches the screen, never its private text.
export const loadInterruptedEvening = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { hasInterruptedEvening } = await import("./child-voice.server");
    return hasInterruptedEvening(context.supabase, context.userId);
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
    return narrationSegment(context, data.storyId, data.scene, data.retry);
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
      .eq("story_id", data.storyId)
      .eq("finished", false);
    if (error) throw new Error("Не удалось сохранить место прослушивания.");
    return { ok: true };
  });
// The opening sounds before the story is saved. Only the first scene of the caller's own
// unfinished request is touched, so a late call cannot move a later place back.
export const saveEarlyPlayback = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(earlyPlaybackSchema)
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("sphere_story_requests")
      .update({ elapsed: data.elapsed })
      .eq("user_id", context.userId)
      .eq("id", data.requestId)
      .eq("finished", false)
      .eq("scene", 0);
    if (error) throw new Error("Не удалось сохранить место прослушивания.");
    return { ok: true };
  });
