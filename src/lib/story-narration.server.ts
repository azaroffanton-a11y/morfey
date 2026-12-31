import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { SPHERE_NARRATION_BUCKET } from "./sphere-story";
import { SpeechKitError, synthesizeSphereSpeechTimed } from "./yandex-speech.server";
import type { NarrationPosition, SpeechBeat } from "./voice-delivery";
import { withSpokenWords } from "./spoken-words";
import { eveningLog } from "./evening-log.server";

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
// Each failed attempt is written to the journal at once, also when a later one succeeds.
async function storeRecording(
  client: SupabaseClient<Database>,
  path: string,
  recording: Blob,
  scene: number,
) {
  const attempts: UploadAttempt[] = [];
  const failed = (failure: unknown, started: number) => {
    const attempt = uploadAttempt(failure, Date.now() - started);
    attempts.push(attempt);
    eveningLog("upload_failed", { scene, attempt: attempts.length, bytes: recording.size, ...attempt });
  };
  for (let attempt = 0; ; attempt++) {
    const started = Date.now();
    try {
      const { error } = await client.storage
        .from(SPHERE_NARRATION_BUCKET)
        .upload(path, recording, { contentType: "audio/mpeg", upsert: false });
      if (!error) return { stored: true, attempts };
      failed(error, started);
    } catch (failure) {
      failed(failure, started);
    }
    // A request that failed on the way back may have stored the file all the same.
    if (await isStored(client, path)) return { stored: true, attempts };
    const wait = NARRATION_UPLOAD_RETRY_MS[attempt];
    if (wait === undefined) return { stored: false, attempts };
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
  const scene = position?.scene ?? 0;
  const started = Date.now();
  let synthesisMs: number | undefined;
  let bytes: number | undefined;
  let retries = 0;
  // One line per scene: how long the voice and its saving took, whatever the outcome.
  const report = (outcome: string) =>
    eveningLog("narration", {
      scene,
      outcome,
      characters: text.length,
      synthesisMs,
      uploadMs: synthesisMs === undefined ? undefined : Date.now() - started - synthesisMs,
      bytes,
      failedUploads: retries,
    });
  try {
    const { audio: blob, words } = await synthesizeSphereSpeechTimed(text, {
      narration: true,
      ...(position ? { position } : {}),
      ...(beats?.length ? { beats } : {}),
      ...(childName ? { childName } : {}),
    });
    synthesisMs = Date.now() - started;
    stage = "recording";
    if (!blob.size) throw new Error("Empty narration");
    // Word timings travel inside the recording as metadata; without them it is stored as is.
    const recording = words.length
      ? new Blob([withSpokenWords(new Uint8Array(await blob.arrayBuffer()), words)], {
          type: "audio/mpeg",
        })
      : blob;
    stage = "upload";
    bytes = recording.size;
    const { stored, attempts } = await storeRecording(client, path, recording, scene);
    retries = attempts.length;
    if (!stored) {
      upload = { bytes: recording.size, attempts };
      throw new Error("Narration upload failed");
    }
    report("ready");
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
    const outcome = (await isStored(client, path))
      ? "ready"
      : failure instanceof SpeechKitError && failure.outcome === "not_started"
        ? "error"
        : "unknown";
    report(outcome === "ready" ? "ready_after_failure" : `${outcome}_at_${stage}`);
    return outcome;
  }
}
