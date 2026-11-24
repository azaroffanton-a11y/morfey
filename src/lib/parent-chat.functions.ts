import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const loadParentChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { readParentMessages } = await import("./parent-chat.server");
    const messages = await readParentMessages(context.supabase, context.userId);
    const { readVoiceNotes } = await import("./child-voice.server");
    const voiceNotes = await readVoiceNotes(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("parent_chat_turns")
      .select("request_id")
      .eq("user_id", context.userId)
      .eq("status", "running")
      .maybeSingle();
    if (error) throw new Error("Не удалось проверить последний ответ.");
    return { messages, voiceNotes, activeRequest: data?.request_id ?? null };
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
