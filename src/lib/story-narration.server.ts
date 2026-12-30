import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { SPHERE_NARRATION_BUCKET } from "./sphere-story";
import { SpeechKitError, synthesizeSphereSpeechTimed } from "./yandex-speech.server";
import type { NarrationPosition, SpeechBeat } from "./voice-delivery";
import { withSpokenWords } from "./spoken-words";

// Pauses between attempts to store a finished recording.
export const NARRATION_UPLOAD_RETRY_MS = [500, 1500];

async function isStored(client: SupabaseClient<Database>, path: string) {
  const slash = path.lastIndexOf("/");
  const name = path.slice(slash + 1);
  try {
    const { data } = await client.storage
      .from(SPHERE_NARRATION_BUCKET)
      .list(path.slice(0, slash), { search: name });
    return data?.some((file) => file.name === name) ?? false;
  } catch {
    return false;
  }
}

// Storing a recording that already exists costs nothing, so a failed upload is repeated;
// the paid synthesis behind it is not. Returns the last failure's name, or nothing once stored.
async function storeRecording(client: SupabaseClient<Database>, path: string, recording: Blob) {
  let status = "StorageError";
  for (let attempt = 0; ; attempt++) {
    try {
      const { error } = await client.storage
        .from(SPHERE_NARRATION_BUCKET)
        .upload(path, recording, { contentType: "audio/mpeg", upsert: false });
      if (!error) return undefined;
      status = error.name;
    } catch (failure) {
      status = failure instanceof Error ? failure.name : "StorageError";
    }
    // A request that failed on the way back may have stored the file all the same.
    if (await isStored(client, path)) return undefined;
    const wait = NARRATION_UPLOAD_RETRY_MS[attempt];
    if (wait === undefined) return status;
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
}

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
    uploadStatus = await storeRecording(client, path, recording);
    if (uploadStatus) throw new Error("Narration upload failed");
    return "ready";
  } catch (failure) {
    console.error("Sphere narration failure", {
      stage,
      ...(position ? { scene: position.scene } : {}),
      ...(uploadStatus ? { uploadStatus } : {}),
      ...(failure instanceof SpeechKitError ? { outcome: failure.outcome, status: failure.status } : {}),
    });
    // Read back an uncertain upload, never replay an uncertain speech request.
    if (await isStored(client, path)) return "ready";
    return failure instanceof SpeechKitError && failure.outcome === "not_started"
      ? "error"
      : "unknown";
  }
}
