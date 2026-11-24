import { generateSpeech, GatewayError } from "@lovable.dev/ai-gateway";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { SPHERE_NARRATION_BUCKET, SPHERE_VOICE } from "./sphere-story";

// Only called after authenticated ownership checks and a durable job/scene claim.
export async function prepareNarrationAudio(
  admin: SupabaseClient<Database>,
  path: string,
  text: string,
  runId: string,
): Promise<"ready" | "error" | "unknown"> {
  try {
    const audio = await generateSpeech(
      {
        model: "openai/gpt-4o-mini-tts",
        voice: SPHERE_VOICE,
        input: text,
        response_format: "mp3",
        speed: 0.95,
        instructions:
          "Говори только на русском. Ты та же тёплая Сфера: мягко, естественно, как сказочник перед сном, без театрального крика. Читай переданный текст дословно, не добавляй вступлений, вопросов или пояснений. Делай естественные паузы и тихие выразительные интонации.",
      },
      { runId, metadata: { narration_path: path } },
    );
    const blob = await audio.blob();
    if (!blob.size) throw new Error("Empty narration");
    const { error } = await admin.storage
      .from(SPHERE_NARRATION_BUCKET)
      .upload(path, blob, { contentType: "audio/mpeg", upsert: false });
    if (error) throw new Error("Narration upload failed");
    return "ready";
  } catch (failure) {
    if (failure instanceof GatewayError)
      console.error("Sphere narration failure", {
        code: failure.code,
        outcome: failure.outcome,
        ids: failure.ids,
      });
    // Read back an uncertain upload, never replay an uncertain speech request.
    const slash = path.lastIndexOf("/");
    const name = path.slice(slash + 1);
    const { data } = await admin.storage
      .from(SPHERE_NARRATION_BUCKET)
      .list(path.slice(0, slash), { search: name });
    if (data?.some((file) => file.name === name)) return "ready";
    return failure instanceof GatewayError && failure.outcome === "not_started"
      ? "error"
      : "unknown";
  }
}
