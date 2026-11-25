import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { SPHERE_NARRATION_BUCKET } from "./sphere-story";
import { SpeechKitError, synthesizeSphereSpeech } from "./yandex-speech.server";
import type { NarrationPosition } from "./voice-delivery";

// Only called after authenticated ownership checks and a durable job/scene claim.
export async function prepareNarrationAudio(
  admin: SupabaseClient<Database>,
  path: string,
  text: string,
  _runId: string,
  position?: NarrationPosition,
): Promise<"ready" | "error" | "unknown"> {
  try {
    const blob = await synthesizeSphereSpeech(text, {
      narration: true,
      ...(position ? { position } : {}),
    });
    if (!blob.size) throw new Error("Empty narration");
    const { error } = await admin.storage
      .from(SPHERE_NARRATION_BUCKET)
      .upload(path, blob, { contentType: "audio/mpeg", upsert: false });
    if (error) throw new Error("Narration upload failed");
    return "ready";
  } catch (failure) {
    if (failure instanceof SpeechKitError)
      console.error("Sphere narration failure", {
        outcome: failure.outcome,
        status: failure.status,
      });
    // Read back an uncertain upload, never replay an uncertain speech request.
    const slash = path.lastIndexOf("/");
    const name = path.slice(slash + 1);
    const { data } = await admin.storage
      .from(SPHERE_NARRATION_BUCKET)
      .list(path.slice(0, slash), { search: name });
    if (data?.some((file) => file.name === name)) return "ready";
    return failure instanceof SpeechKitError && failure.outcome === "not_started"
      ? "error"
      : "unknown";
  }
}
