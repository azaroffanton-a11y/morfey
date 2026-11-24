import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { worldSchema } from "./world-schema";
import { generateOwnedStory } from "./story-generation.server";
import { generateSpeech, GatewayError } from "@lovable.dev/ai-gateway";
import { narrationText, SPHERE_NARRATION_BUCKET, SPHERE_VOICE } from "./sphere-story";

type Owner = { supabase: SupabaseClient<Database>; userId: string };

export async function readSphereRequest(owner: Owner) {
  const { data, error } = await owner.supabase
    .from("sphere_story_requests")
    .select("id,status,story_id,scene,elapsed,finished")
    .eq("user_id", owner.userId)
    .eq("finished", false)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Не удалось восстановить сказку.");
  return data;
}

export async function runSphereStory(owner: Owner, requestId: string) {
  const { data, error } = await owner.supabase
    .from("sphere_story_requests")
    .select("status,story_id")
    .eq("id", requestId)
    .eq("user_id", owner.userId)
    .maybeSingle();
  if (error || !data) throw new Error("Подтверждённая просьба о сказке не найдена.");
  if (data.story_id && data.status === "saved") return { storyId: data.story_id };
  if (data.status !== "pending")
    throw new Error(
      data.status === "running"
        ? "Сказка уже создаётся. Повторный запуск не нужен."
        : "Эта попытка завершена. Начните новый разговор, когда будете готовы.",
    );
  return generateOwnedStory(owner, { requestId, runId: requestId });
}

async function signedAudio(owner: Owner, path: string) {
  const { data, error } = await owner.supabase.storage
    .from(SPHERE_NARRATION_BUCKET)
    .createSignedUrl(path, 3600);
  if (error || !data) throw new Error("Не удалось открыть сохранённый голос.");
  return { url: data.signedUrl };
}

export async function narrationSegment(owner: Owner, storyId: string, scene: number) {
  const { data: raw, error: readError } = await owner.supabase.rpc("read_universe");
  if (readError || !raw) throw new Error("Сказка не найдена.");
  const world = worldSchema.parse({ ...(raw as object), job: null });
  const story = world.stories.find((entry) => entry.id === storyId);
  if (!story) throw new Error("Сказка не найдена.");
  const text = narrationText(story, scene);
  const { data: existing, error } = await owner.supabase
    .from("story_narration")
    .select("status,path")
    .eq("user_id", owner.userId)
    .eq("story_id", storyId)
    .eq("scene", scene)
    .maybeSingle();
  if (error) throw new Error("Не удалось проверить озвучку.");
  if (existing?.status === "ready" && existing.path) return signedAudio(owner, existing.path);
  if (existing)
    throw new Error(
      existing.status === "generating"
        ? "Голос ещё готовится. Повторная озвучка не запускается."
        : "Озвучка этой части не завершилась. Текст сказки сохранён в чате для родителей; повторная платная попытка не запускается автоматически.",
    );
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error: claimError } = await supabaseAdmin
    .from("story_narration")
    .insert({ user_id: owner.userId, story_id: storyId, scene, status: "generating" });
  if (claimError) throw new Error("Эта часть уже озвучивается на другом устройстве.");
  const path = `${owner.userId}/${storyId}/${scene}.mp3`;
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
      { runId: crypto.randomUUID(), metadata: { story_id: storyId, scene: String(scene) } },
    );
    const blob = await audio.blob();
    if (blob.size === 0) throw new Error("Empty narration");
    const { error: uploadError } = await supabaseAdmin.storage
      .from(SPHERE_NARRATION_BUCKET)
      .upload(path, blob, { contentType: "audio/mpeg", upsert: false });
    if (uploadError) throw new Error("Narration upload failed");
    const { error: savedError } = await supabaseAdmin
      .from("story_narration")
      .update({ status: "ready", path })
      .eq("user_id", owner.userId)
      .eq("story_id", storyId)
      .eq("scene", scene);
    if (savedError) throw new Error("Narration metadata save failed");
    return signedAudio(owner, path);
  } catch (failure) {
    // Do not replay uncertain paid requests; attempt only a read-back of a completed upload.
    const { data: uploaded } = await supabaseAdmin.storage
      .from(SPHERE_NARRATION_BUCKET)
      .list(`${owner.userId}/${storyId}`, { search: `${scene}.mp3` });
    if (uploaded?.some((file) => file.name === `${scene}.mp3`)) {
      await supabaseAdmin
        .from("story_narration")
        .update({ status: "ready", path })
        .eq("user_id", owner.userId)
        .eq("story_id", storyId)
        .eq("scene", scene);
      return signedAudio(owner, path);
    }
    await supabaseAdmin
      .from("story_narration")
      .update({
        status:
          failure instanceof GatewayError && failure.outcome === "not_started"
            ? "error"
            : "unknown",
      })
      .eq("user_id", owner.userId)
      .eq("story_id", storyId)
      .eq("scene", scene);
    if (failure instanceof GatewayError)
      console.error("Sphere narration failure", {
        code: failure.code,
        outcome: failure.outcome,
        ids: failure.ids,
      });
    throw new Error(
      "Не удалось подготовить голос. Сказка сохранена в чате для родителей; новая сказка или повторная озвучка автоматически не создаются.",
    );
  }
}
