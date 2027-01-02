import { clearedScopes } from "./profile-settings";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { knowledgeTagSchema } from "./knowledge";
export const completeIntroduction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        name: z.string().trim().min(1).max(30),
        age: z.number().int().min(2).max(12),
        interests: z.array(z.string().trim().min(1).max(100)).max(30),
      })
      .strict()
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.rpc("complete_introduction", {
      p_name: data.name,
      p_age: data.age,
      p_interests: data.interests,
    });
    if (error) throw new Error("Не удалось сохранить знакомство. Попробуйте ещё раз.");
    return { ok: true };
  });
export const saveKnowledge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    knowledgeTagSchema.omit({ source: true, addedAt: true }).strict().parse(input),
  )
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.rpc("mutate_knowledge", {
      p_key: data.key,
      p_category: data.category,
      p_text: data.text,
      p_deleted: data.deleted,
    });
    if (error)
      throw new Error(
        error.message.includes("ALREADY_RUNNING")
          ? "Дождитесь завершения сказки, затем измените память."
          : "Не удалось сохранить тег. Проверьте значение и повторите.",
      );
    return { ok: true };
  });
export const clearAccountData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        scope: z.enum(["history", "world", "account"]),
        confirmation: z.literal("Удалить"),
      })
      .strict()
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    for (const scope of clearedScopes(data.scope)) {
      const { error } = await context.supabase.rpc("clear_account_data", { p_scope: scope });
      if (error)
        throw new Error(
          error.message.includes("ALREADY_RUNNING")
            ? "Сначала завершите разговор или создание сказки."
            : "Не удалось очистить данные. Повторите очистку.",
        );
    }
    {
      const { removeOwnedNarration } = await import("./account-storage.server");
      const { narrationMedia } = await import("./media.server");
      await removeOwnedNarration(narrationMedia(context.supabase, context.userId));
      if (data.scope === "account") {
        // The account removes only itself, and only once its data is gone.
        const { error: authError } = await context.supabase.rpc("delete_own_account");
        if (authError)
          throw new Error("Данные очищены, но аккаунт пока не удалён. Повторите удаление.");
      }
    }
    return { ok: true };
  });
