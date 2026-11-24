import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const loadParentChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { readParentMessages } = await import("./parent-chat.server");
    const messages = await readParentMessages(context.supabase, context.userId);
    const { voiceTranscriptSchema } = await import("./journal");
    const { worldSchema } = await import("./world-schema");
    const voiceNotes = [];
    const storyRequests = [];
    for (let start = 0; ; start += 500) {
      const { data, error } = await context.supabase
        .from("child_voice_sessions")
        .select("id,caller_text,created_at,transcript")
        .eq("user_id", context.userId)
        .order("created_at")
        .order("id")
        .range(start, start + 499);
      if (error) throw new Error("Не удалось загрузить разговоры со Сферой.");
      for (const row of data ?? [])
        voiceNotes.push({ ...row, transcript: voiceTranscriptSchema.parse(row.transcript) });
      if (!data || data.length < 500) break;
    }
    for (let start = 0; ; start += 500) {
      const { data, error } = await context.supabase
        .from("sphere_story_requests")
        .select("id,status,story_id,creating_at,finished_at,playback_outcome")
        .eq("user_id", context.userId)
        .order("created_at")
        .order("id")
        .range(start, start + 499);
      if (error) throw new Error("Не удалось загрузить историю сказок.");
      storyRequests.push(...(data ?? []));
      if (!data || data.length < 500) break;
    }
    const { data: raw, error: worldError } = await context.supabase.rpc("read_universe");
    if (worldError || !raw) throw new Error("Не удалось загрузить мир ребёнка.");
    const world = worldSchema.parse({ ...(raw as object), job: null });
    const { data, error } = await context.supabase
      .from("parent_chat_turns")
      .select("request_id")
      .eq("user_id", context.userId)
      .eq("status", "running")
      .maybeSingle();
    if (error) throw new Error("Не удалось проверить последний ответ.");
    return { messages, voiceNotes, storyRequests, world, activeRequest: data?.request_id ?? null };
  });

export const cancelParentResponse = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ requestId: z.string().uuid() }).strict().parse(input),
  )
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.rpc("end_parent_chat", { p_request: data.requestId });
    if (error) throw new Error("Не удалось остановить ответ. Обновите переписку.");
    return { ok: true };
  });
