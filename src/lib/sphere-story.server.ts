import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { worldSchema } from "./world-schema";
import { generateOwnedStory } from "./story-generation.server";
import { narrationText, SPHERE_NARRATION_BUCKET } from "./sphere-story";
import { prepareNarrationAudio } from "./story-narration.server";
import { effectBeats } from "./voice-delivery";
import { decodeStoryRequest } from "./story-brief";
import type { EarlyScene } from "./story-stream";
import { eveningLog, shortId } from "./evening-log.server";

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

// One stretch of the road (or a plain reminder when there was no shared scene) of the
// caller's own unfinished request, in the Sphere's voice.
export async function waitingSpeech(owner: Owner, requestId: string, index: number) {
  const { data } = await owner.supabase
    .from("sphere_story_requests")
    .select("status,confirmed_text")
    .eq("id", requestId)
    .eq("user_id", owner.userId)
    .maybeSingle();
  if (!data || (data.status !== "pending" && data.status !== "running")) return { audio: null };
  let line: string | undefined;
  let listener: string | undefined;
  let road = false;
  try {
    const brief = decodeStoryRequest(data.confirmed_text).brief;
    line = brief?.waiting[index];
    listener = brief?.listener;
    road = (brief?.prologue.length ?? 0) > 0;
  } catch {
    return { audio: null };
  }
  if (!line) return { audio: null };
  const { synthesizeSphereSpeech, speechBase64 } = await import("./yandex-speech.server");
  try {
    return {
      audio: await speechBase64(
        await synthesizeSphereSpeech(line, listener ? { childName: listener } : {}),
      ),
      road,
    };
  } catch {
    return { audio: null }; // Optional speech: the music continues without it.
  }
}

export async function runSphereStory(
  owner: Owner,
  requestId: string,
  onFirstScene?: (scene: EarlyScene) => void,
  signal?: AbortSignal,
) {
  const { data, error } = await owner.supabase
    .from("sphere_story_requests")
    .select("status,story_id,confirmed_text")
    .eq("id", requestId)
    .eq("user_id", owner.userId)
    .maybeSingle();
  if (error || !data) throw new Error("Подтверждённая просьба о сказке не найдена.");
  if (data.story_id && data.status === "saved") return { storyId: data.story_id };
  // Another connection is already writing it: the caller keeps watching the request.
  if (data.status === "running") return { running: true as const };
  if (data.status !== "pending")
    throw new Error("Эта попытка завершена. Начните новый разговор, когда будете готовы.");
  const { brief } = decodeStoryRequest(data.confirmed_text);
  return generateOwnedStory(owner, {
    requestId,
    runId: requestId,
    ...(brief ? { brief } : {}),
    ...(onFirstScene ? { onFirstScene } : {}),
    ...(signal ? { signal } : {}),
  });
}

async function signedAudio(owner: Owner, path: string) {
  const { data, error } = await owner.supabase.storage
    .from(SPHERE_NARRATION_BUCKET)
    .createSignedUrl(path, 3600);
  if (error || !data) throw new Error("Не удалось открыть сохранённый голос.");
  return { url: data.signedUrl };
}

async function awaitClaimedAudio(owner: Owner, storyId: string, scene: number) {
  // Read-only waiting for another tab's durable claim, never another synthesis.
  const deadline = Date.now() + 90_000;
  let nextStorageCheck = Date.now();
  while (Date.now() < deadline) {
    const { data, error } = await owner.supabase
      .from("story_narration")
      .select("status,path,created_at")
      .eq("user_id", owner.userId)
      .eq("story_id", storyId)
      .eq("scene", scene)
      .maybeSingle();
    if (error || !data) throw new Error("Не удалось проверить готовность голоса.");
    if (data.status === "ready" && data.path) return signedAudio(owner, data.path);
    if (data.status !== "generating") break;
    // A Worker can die after upload but before status save. Recover the exact file,
    // never reclaim a slow/uncertain synthesis based only on an arbitrary timeout.
    if (Date.now() >= nextStorageCheck && Date.now() - Date.parse(data.created_at) > 30_000) {
      nextStorageCheck = Date.now() + 5000;
      const path = `${owner.userId}/${storyId}/${scene}.mp3`;
      const { data: recording } = await owner.supabase.storage
        .from(SPHERE_NARRATION_BUCKET)
        .download(path);
      if (recording?.size) {
        await owner.supabase.rpc("finish_story_narration", {
          p_story: storyId,
          p_scene: scene,
          p_status: "ready",
        });
        return signedAudio(owner, path);
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 600));
  }
  throw new Error("Голос ещё не готов. Повторная платная озвучка не запускается.");
}

// What the listener waits for before a scene can sound: found, awaited or voiced now.
export async function narrationSegment(owner: Owner, storyId: string, scene: number, retry = false) {
  const started = Date.now();
  let outcome = "failed";
  try {
    const result = await findNarrationSegment(owner, storyId, scene, retry);
    outcome = "ready";
    return result;
  } finally {
    eveningLog("scene", { story: shortId(storyId), scene, outcome, retry, ms: Date.now() - started });
  }
}

async function findNarrationSegment(owner: Owner, storyId: string, scene: number, retry: boolean) {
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
  if (existing?.status === "generating") return awaitClaimedAudio(owner, storyId, scene);
  if (existing) {
    // A settled failure may still have its exact recording. Never synthesize to check it.
    const path = `${owner.userId}/${storyId}/${scene}.mp3`;
    const { data: recording } = await owner.supabase.storage.from(SPHERE_NARRATION_BUCKET).download(path);
    if (recording?.size) {
      const { error: recoveredError } = await owner.supabase.rpc("finish_story_narration", {
        p_story: storyId, p_scene: scene, p_status: "ready",
      });
      if (recoveredError) throw new Error("Не удалось восстановить сохранённый голос.");
      return signedAudio(owner, path);
    }
    if (!retry) throw new Error("Озвучка этой части не завершилась. Текст сказки сохранён в чате для родителей; повторная платная попытка не запускается автоматически.");
  }
  const { data: claimed, error: claimError } = await owner.supabase.rpc(
    existing && retry ? "retry_story_narration" : "claim_story_narration", {
      p_story: storyId, p_scene: scene,
    });
  if (claimError) throw new Error("Не удалось начать озвучку этой части.");
  if (!claimed) {
    if (existing && retry) throw new Error("Ручная попытка уже использована или ещё выполняется. Можно завершить сказку; её текст сохранён.");
    return awaitClaimedAudio(owner, storyId, scene);
  }
  const path = `${owner.userId}/${storyId}/${scene}.mp3`;
  const status = await prepareNarrationAudio(
    owner.supabase,
    path,
    text,
    crypto.randomUUID(),
    { scene, sceneCount: story.scenes.length },
    // Every sound that answers an action gets room after its sentence to be heard in.
    effectBeats(story.scenes[scene]?.soundCues ?? []),
    world.child.name,
  );
  const { error: savedError } = await owner.supabase.rpc("finish_story_narration", {
    p_story: storyId,
    p_scene: scene,
    p_status: status,
  });
  if (savedError || status !== "ready")
    throw new Error(
      "Не удалось подготовить голос. Сказка сохранена в чате для родителей; новая сказка или повторная озвучка автоматически не создаются.",
    );
  return signedAudio(owner, path);
}
