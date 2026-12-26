import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { SPHERE_NARRATION_BUCKET } from "./sphere-story";
import { SpeechKitError, synthesizeSphereSpeechTimed } from "./yandex-speech.server";
import type { NarrationPosition, SpeechBeat } from "./voice-delivery";
import { withSpokenWords } from "./spoken-words";

// Only called after authenticated ownership checks and a durable job/scene claim.
export async function prepareNarrationAudio(
  // The signed-in owner's client: storage accepts only that account's own prefix.
  client: SupabaseClient<Database>,
  path: string,
  text: string,
  _runId: string,
  position?: NarrationPosition,
  beats?: SpeechBeat[],
  childName?: string,
): Promise<"ready" | "error" | "unknown"> {
  let stage = "synthesis";
  let uploadStatus: string | undefined;
  try {
    const { audio: blob, words } = await synthesizeSphereSpeechTimed(text, {
      narration: true,
      ...(position ? { position } : {}),
      ...(beats?.length ? { beats } : {}),
      ...(childName ? { childName } : {}),
    });
    stage = "recording";
    if (!blob.size) throw new Error("Empty narration");
    // Word timings travel inside the recording as metadata; without them it is stored as is.
    const recording = words.length
      ? new Blob([withSpokenWords(new Uint8Array(await blob.arrayBuffer()), words)], {
          type: "audio/mpeg",
        })
      : blob;
    stage = "upload";
    const { error } = await client.storage
      .from(SPHERE_NARRATION_BUCKET)
      .upload(path, recording, { contentType: "audio/mpeg", upsert: false });
    if (error) { uploadStatus = error.name; throw new Error("Narration upload failed"); }
    return "ready";
  } catch (failure) {
    console.error("Sphere narration failure", {
      stage,
      ...(position ? { scene: position.scene } : {}),
      ...(uploadStatus ? { uploadStatus } : {}),
      ...(failure instanceof SpeechKitError ? { outcome: failure.outcome, status: failure.status } : {}),
    });
    // Read back an uncertain upload, never replay an uncertain speech request.
    const slash = path.lastIndexOf("/");
    const name = path.slice(slash + 1);
    const { data } = await client.storage
      .from(SPHERE_NARRATION_BUCKET)
      .list(path.slice(0, slash), { search: name });
    if (data?.some((file) => file.name === name)) return "ready";
    return failure instanceof SpeechKitError && failure.outcome === "not_started"
      ? "error"
      : "unknown";
  }
}
