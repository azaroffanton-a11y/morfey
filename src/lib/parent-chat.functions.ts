import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const loadParentChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { readParentMessages } = await import("./parent-chat.server");
    const { voiceTranscriptSchema } = await import("./journal");
    const { worldSchema } = await import("./world-schema");
    // Independent reads run together so the journal opens after the slowest one, not their sum.
    const readVoices = async () => {
      const notes = [];
      for (let start = 0; ; start += 500) {
        const { data, error } = await context.supabase
          .from("child_voice_sessions")
          .select("id,caller_text,created_at,transcript")
          .eq("user_id", context.userId)
          .order("created_at")
          .order("id")
          .range(start, start + 499);
        if (error) throw new Error("Не удалось загрузить разговоры с Морфеем.");
        for (const row of data ?? [])
          notes.push({ ...row, transcript: voiceTranscriptSchema.parse(row.transcript) });
        if (!data || data.length < 500) return notes;
      }
    };
    const readRequests = async () => {
      const requests = [];
      for (let start = 0; ; start += 500) {
        const { data, error } = await context.supabase
          .from("sphere_story_requests")
          .select("id,status,story_id,creating_at,finished_at,playback_outcome")
          .eq("user_id", context.userId)
          .order("created_at")
          .order("id")
          .range(start, start + 499);
        if (error) throw new Error("Не удалось загрузить историю сказок.");
        requests.push(...(data ?? []));
        if (!data || data.length < 500) return requests;
      }
    };
    const readWorld = async () => {
      const { data: raw, error } = await context.supabase.rpc("read_universe");
      if (error || !raw) throw new Error("Не удалось загрузить мир ребёнка.");
      return worldSchema.parse({ ...(raw as object), job: null });
    };
    const readRunning = async () => {
      const { data, error } = await context.supabase
        .from("parent_chat_turns")
        .select("request_id")
        .eq("user_id", context.userId)
        .eq("status", "running")
        .maybeSingle();
      if (error) throw new Error("Не удалось проверить последний ответ.");
      return data?.request_id ?? null;
    };
    const [messages, voiceNotes, storyRequests, world, activeRequest] = await Promise.all([
      readParentMessages(context.supabase, context.userId),
      readVoices(),
      readRequests(),
      readWorld(),
      readRunning(),
    ]);
    return { messages, voiceNotes, storyRequests, world, activeRequest };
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
