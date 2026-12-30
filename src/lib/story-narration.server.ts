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

type UploadAttempt = { ms: number; name: string; status?: number; code?: string; cause?: string };

// What a failed upload says about itself without its message: messages can carry file paths,
// which hold account ids. Names and codes of the underlying network failure are followed inwards.
function uploadAttempt(failure: unknown, ms: number): UploadAttempt {
  const read = (value: unknown, key: string) =>
    typeof value === "object" && value !== null ? (value as Record<string, unknown>)[key] : undefined;
  const text = (value: unknown) => (typeof value === "string" && value ? value : undefined);
  const status = read(failure, "status");
  const code = text(read(failure, "code"));
  const chain: string[] = [];
  let inner = read(failure, "originalError") ?? read(failure, "cause");
  for (let depth = 0; inner !== undefined && depth < 3; depth++) {
    const label = text(read(inner, "code")) ?? text(read(inner, "name"));
    if (label) chain.push(label);
    inner = read(inner, "cause");
  }
  return {
    ms,
    name: text(read(failure, "name")) ?? "StorageError",
    ...(typeof status === "number" ? { status } : {}),
    ...(code ? { code } : {}),
    ...(chain.length ? { cause: chain.join(">") } : {}),
  };
}

// Storing a recording that already exists costs nothing, so a failed upload is repeated;
// the paid synthesis behind it is not. Returns every failed attempt, or nothing once stored.
async function storeRecording(client: SupabaseClient<Database>, path: string, recording: Blob) {
  const attempts: UploadAttempt[] = [];
  for (let attempt = 0; ; attempt++) {
    const started = Date.now();
    try {
      const { error } = await client.storage
        .from(SPHERE_NARRATION_BUCKET)
        .upload(path, recording, { contentType: "audio/mpeg", upsert: false });
      if (!error) return undefined;
      attempts.push(uploadAttempt(error, Date.now() - started));
    } catch (failure) {
      attempts.push(uploadAttempt(failure, Date.now() - started));
    }
    // A request that failed on the way back may have stored the file all the same.
    if (await isStored(client, path)) return undefined;
    const wait = NARRATION_UPLOAD_RETRY_MS[attempt];
    if (wait === undefined) return attempts;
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
  let upload: { bytes: number; attempts: UploadAttempt[] } | undefined;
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
    const attempts = await storeRecording(client, path, recording);
    if (attempts) {
      upload = { bytes: recording.size, attempts };
      throw new Error("Narration upload failed");
    }
    return "ready";
  } catch (failure) {
    console.error("Sphere narration failure", {
      stage,
      ...(position ? { scene: position.scene } : {}),
      ...(upload
        ? { uploadStatus: upload.attempts.at(-1)?.name, bytes: upload.bytes, attempts: upload.attempts }
        : {}),
      ...(failure instanceof SpeechKitError ? { outcome: failure.outcome, status: failure.status } : {}),
    });
    // Read back an uncertain upload, never replay an uncertain speech request.
    if (await isStored(client, path)) return "ready";
    return failure instanceof SpeechKitError && failure.outcome === "not_started"
      ? "error"
      : "unknown";
  }
}
