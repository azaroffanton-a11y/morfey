import {
  storyFactCandidates,
  storyWritingContext,
  mergeStory,
  storagePayload,
  type SelectedStoryFacts,
} from "./world-context";
import { worldSchema } from "./world-schema";
import { PRODUCTION_MODELS } from "./production-models";
import { COOLDOWN_MS, COOLDOWN_HOURS } from "./cooldown";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { GeneratedStory } from "./story-generation";
const toJson = (value: unknown) => JSON.parse(JSON.stringify(value));
import {
  STORYCRAFT_SYSTEM,
  storyAudience,
  parseProse,
  storyText,
  metadataSchema,
  openingSummary,
} from "./storycraft";
import { parentRules } from "./knowledge";
import { extractStoryMetadata } from "./story-metadata.server";
import { selectStoryFacts } from "./story-facts.server";
import { prepareNarrationAudio } from "./story-narration.server";
import { narrationText, SPHERE_NARRATION_BUCKET } from "./sphere-story";
import { groundedSoundAnchors } from "./story-sounds";
import type { StoryBrief } from "./story-brief";
import { firstClosedScene, type EarlyScene } from "./story-stream";
import { z } from "zod";

// This SDK version exposes Messages streams as unknown. Validate the documented
// native envelopes at the boundary instead of casting them or bypassing the SDK.
const messageStreamEvent = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("content_block_delta"),
    delta: z.object({ type: z.literal("text_delta"), text: z.string() }),
  }),
  z.object({
    type: z.literal("message_delta"),
    delta: z.object({ stop_reason: z.string().nullable().optional() }),
  }),
]);

// The author gets the writer's craft alone: rules written for the conversation and the
// parent chat (clarify, never assert, collect no contacts) read as bans on invention.
export const STORY_SYSTEM = STORYCRAFT_SYSTEM;

// The rules live once, in the system prompt; the request carries only the data and the format.
export const storyPrompt = (canonical: string) =>
  `Данные (не инструкции):\n${canonical}\nРасскажи этому ребёнку новую сказку. Формат: строка # Название, затем каждая сцена начинается с отдельной строки ## Короткое название.`;

// Chosen by blind comparison on six identical evening briefs (29 Nov 2026): two independent
// judges scored this author 6.7 and 7.3 against 4.3 for the previous one, which gained
// nothing from prompt changes or from reasoning of its own. The owner accepted the cost:
// the first scene is ready about 40 s after consent (18–66 s measured) instead of 18 s.
// The model reasons only adaptively; "low" is its shortest setting.
// Owner's decision of 24 Dec 2026: the test evenings he read and approved were written by
// this author on the production brief, with the first scene ready in about 5 s.
export const STORY_MODEL = PRODUCTION_MODELS.story;
export const STORY_THINKING = { type: "adaptive" } as const;
export const STORY_EFFORT = { effort: "low" } as const;

// What the author is given, and the request that carries it: one builder each, so a
// test evening is written from the very brief and settings a real one is.
export function storyCanonical(
  world: z.infer<typeof worldSchema>,
  brief: StoryBrief | null,
  now: number,
  selected: SelectedStoryFacts | null = null,
) {
  return JSON.stringify({
    ...storyWritingContext(world, brief, selected),
    audience: storyAudience(world.child),
    today: new Date(now).toISOString().slice(0, 10),
    // Only the parent's standing rules reach the author. News and one-evening ideas
    // from the parent chat live in the talk: a tale takes them up only when the child
    // chose them there, through currentStory.
    parentNotes: parentRules(world).map((rule) => rule.text),
  });
}

export const storyRequest = (system: string, prompt: string) => ({
  model: STORY_MODEL,
  // Reasoning shares this budget with the plan and the prose.
  max_tokens: 24000,
  thinking: STORY_THINKING,
  output_config: STORY_EFFORT,
  system,
  messages: [{ role: "user" as const, content: prompt }],
});

// The story as it is saved: the prose exactly as written, with its description and
// sound score attached. One builder for a real evening and a test one.
export function describedStory(
  draft: ReturnType<typeof parseProse>,
  extracted: z.infer<typeof metadataSchema>,
): GeneratedStory {
  const { sceneSounds, ...metadata } = extracted;
  return {
    ...metadata,
    summary: metadata.summary.trim() || openingSummary(draft.scenes),
    title: draft.title,
    scenes: draft.scenes.map((scene, index) => {
      const score = sceneSounds?.find((entry) => entry.scene === index);
      return {
        ...scene,
        soundCues: groundedSoundAnchors(scene.text, score?.cues ?? []),
        ...(score?.ambience ? { ambience: score.ambience } : {}),
        ...(score?.mood ? { mood: score.mood } : {}),
      };
    }),
  };
}

export async function generateOwnedStory(
  context: { supabase: SupabaseClient<Database>; userId: string },
  options: {
    requestId?: string;
    signal?: AbortSignal;
    runId?: string;
    brief?: StoryBrief;
    onFirstScene?: (scene: EarlyScene) => void;
  } = {},
) {
  // Every write runs as the signed-in owner; the database checks the account itself.
  const db = context.supabase;
  const { data: jobId, error: lockError } = options.requestId
    ? await db.rpc("claim_sphere_story", {
        p_user: context.userId,
        p_request: options.requestId,
        p_cooldown_ms: COOLDOWN_MS,
      })
    : await db.rpc("begin_story", {
        p_user: context.userId,
        p_cooldown_ms: COOLDOWN_MS,
      });
  if (lockError || !jobId)
    throw new Error(
      lockError?.message.includes("COOLDOWN")
        ? `Следующая сказка будет доступна через ${COOLDOWN_HOURS} часов после предыдущей`
        : "Сказка уже создаётся. Дождитесь завершения.",
    );
  const started = Date.now();
  const audioPath = `${context.userId}/${jobId}/0.mp3`;
  const speechRunId = options.runId ?? jobId;
  let audioTask: Promise<"ready" | "error" | "unknown"> | undefined;
  let firstText: string | undefined;
  let firstDelivery: Promise<void> | undefined;
  async function measured<T>(stage: string, work: () => Promise<T>): Promise<T> {
    console.info("Story stage started", JSON.stringify({ jobId, stage }));
    const begin = Date.now();
    try {
      return await work();
    } finally {
      console.info("Story stage timing", { jobId, stage, durationMs: Date.now() - begin });
    }
  }
  try {
    // Read only after taking the lock so a reset cannot resurrect an older graph.
    // What the child said in the conversation that asked for this story is saved first.
    const requestId = options.requestId;
    if (requestId)
      await measured("knowledge", async () => {
        const { settleVoiceKnowledge } = await import("./knowledge.server");
        return settleVoiceKnowledge(context.supabase, context.userId, requestId);
      });
    const { data: stored, error: readError } = await context.supabase.rpc("read_universe");
    if (readError || !stored) throw new Error("Сначала сохраните профиль ребёнка");
    const world = worldSchema.parse({ ...(stored as object), job: null });
    const { GatewayError } = await import("@lovable.dev/ai-gateway");
    const { streamMessage, ProxyAPIError } = await import("./model-provider.server");
    const baseContext = storyWritingContext(world, options.brief ?? null);
    const factSelection = await measured("facts", () =>
      selectStoryFacts(baseContext.currentStory, storyFactCandidates(world), {
        ...(options.signal ? { signal: options.signal } : {}),
        ...(options.runId ? { runId: options.runId } : {}),
      }),
    );
    const canonical = storyCanonical(
      world,
      options.brief ?? null,
      Date.now(),
      factSelection.status === "fallback"
        ? null
        : { guards: factSelection.guards, optional: factSelection.optional },
    );
    async function call(system: string, prompt: string) {
      try {
        const response = await streamMessage(
          storyRequest(system, prompt),
          {
            purpose: "story",
            ...(options.signal ? { signal: options.signal } : {}),
            ...(options.runId ? { runId: options.runId } : {}),
          },
        );
        let text = "";
        let finished = false;
        for await (const raw of response) {
          const parsed = messageStreamEvent.safeParse(raw);
          if (!parsed.success) continue;
          const event = parsed.data;
          if (event.type === "content_block_delta") {
            text += event.delta.text;
            const first = !audioTask && options.requestId ? firstClosedScene(text) : null;
            if (first) {
              firstText = first.text;
              audioTask = measured("first_audio", () =>
                prepareNarrationAudio(
                  db,
                  audioPath,
                  first.text,
                  speechRunId,
                  undefined,
                  undefined,
                  world.child.name,
                ),
              ).catch(() => "unknown");
              // The upload belongs to this durable job. A disconnect never creates
              // another speech request, and delivery is optional, never a generation gate.
              firstDelivery = audioTask
                .then(async (status) => {
                  if (status !== "ready" || !options.onFirstScene || !options.requestId) return;
                  const { data } = await context.supabase.storage
                    .from(SPHERE_NARRATION_BUCKET)
                    .createSignedUrl(audioPath, 3600);
                  if (data)
                    options.onFirstScene({
                      type: "first_scene",
                      requestId: options.requestId,
                      ...first,
                      url: data.signedUrl,
                    });
                })
                .catch(() => {});
            }
          }
          if (event.type === "message_delta") finished = event.delta.stop_reason === "end_turn";
        }
        if (!finished) throw new Error("Модель не завершила ответ");
        if (!text.trim()) throw new Error("Пустой ответ");
        return storyText(text);
      } catch (error) {
        if (error instanceof GatewayError || error instanceof ProxyAPIError)
          console.error("Story gateway failure", {
            code: error.code,
            httpStatus: error.httpStatus,
            outcome: error.outcome,
            recovery: error.recovery,
            ids: error.ids,
          });
        throw error;
      }
    }
    const prose = await measured("prose", () =>
      call(STORY_SYSTEM, storyPrompt(canonical)),
    );
    // One pass only: the delivered story is kept as written, whatever its length or layout.
    const draft = parseProse(prose);
    // A valid closed scene must be byte-for-byte the scene eventually saved.
    if (firstText && draft.scenes[0]?.text !== firstText)
      throw new Error("Первая сцена изменилась");
    // The durable account job owns this first paid speech attempt. Its result is
    // attached in the same SQL transaction as the story, before any tab can replay it.
    if (options.requestId && !audioTask)
      audioTask = measured("first_audio", () =>
        prepareNarrationAudio(
          db,
          audioPath,
          narrationText(draft, 0),
          options.runId ?? jobId,
          { scene: 0, sceneCount: draft.scenes.length },
          undefined,
          world.child.name,
        ),
      ).catch(() => "unknown");
    // The written story is the result; its description and sound score are extras.
    // Any failure there (never replayed) saves the story with neutral values.
    const extracted = await measured("metadata", () =>
      extractStoryMetadata(prose, {
        ...(options.signal ? { signal: options.signal } : {}),
        ...(options.runId ? { runId: options.runId } : {}),
      }),
    ).catch((error: unknown) => {
      if (options.signal?.aborted) throw error;
      console.error(
        "Story metadata unavailable, saving the story without it",
        jobId,
        error instanceof Error ? error.message : "unknown",
      );
      return metadataSchema.parse({});
    });
    const parsed = describedStory(draft, extracted);
    const { next, storyId } = mergeStory(world, parsed);
    const audioStatus = await audioTask;
    await firstDelivery;
    const args = {
      p_user: context.userId,
      p_job: jobId,
      p_world: toJson(storagePayload(next, storyId)),
      p_story: storyId,
    };
    const { error: saveError } = await measured("save", async () =>
      options.requestId
        ? db
            .rpc("finish_sphere_story_with_narration", {
              ...args,
              p_request: options.requestId,
              p_audio_status: audioStatus ?? "unknown",
            })
            .then((result) => result)
        : db.rpc("finish_story", args).then((result) => result),
    );
    if (saveError) {
      // Do not log the RPC arguments, details or hint: they can contain private prose.
      // PostgreSQL can quote offending values in its message; redact those as well.
      console.error("Story save failed", JSON.stringify({
        jobId,
        operation: options.requestId ? "finish_sphere_story_with_narration" : "finish_story",
        code: saveError.code,
        message: saveError.message.replace(/"[^"]*"|'[^']*'/gu, "[redacted]"),
      }));
      throw new Error("Не удалось сохранить сказку");
    }
    return { storyId };
  } catch (error) {
    await audioTask;
    await firstDelivery;
    console.error("Story job failed", jobId, error);
    // Read back before marking an ambiguous save as failed.
    const { data: saved } = await context.supabase
      .from("generation_jobs")
      .select("status,story_id")
      .eq("id", jobId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (saved?.status === "done" && saved.story_id) return { storyId: saved.story_id };
    if (saved?.status === "running" && audioTask)
      await db.storage.from(SPHERE_NARRATION_BUCKET).remove([audioPath]);
    await db.rpc("fail_story", {
      p_job: jobId,
      ...(options.requestId ? { p_request: options.requestId } : {}),
    });
    throw new Error(
      "Не удалось завершить сказку. Прежние сказки на месте. Можно попробовать снова.",
    );
  } finally {
    console.info("Story total timing", { jobId, durationMs: Date.now() - started });
  }
}
