import { createServerFn } from "@tanstack/react-start";
import { storagePayload } from "./world-context";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { childSchema, voiceSchema, worldSchema } from "./world-schema";
import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";

export const toJson = (value: unknown): Json => JSON.parse(JSON.stringify(value));

export const resetCloudUniverse = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase.rpc("reset_universe");
    if (error)
      throw new Error(
        error.message.includes("ALREADY_RUNNING")
          ? "Дождитесь завершения сказки перед новым стартом"
          : "Не удалось очистить вселенную",
      );
    return { ok: true };
  });

export const loadUniverse = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("read_universe");
    if (error) throw new Error("Не удалось загрузить вселенную");
    // Database JSON null errors are normalized before validation.
    if (!data) return null;
    const world = data as Record<string, Json>;
    const job = world["job"];
    if (job && typeof job === "object" && !Array.isArray(job)) {
      if (job["error"] === null) delete job["error"];
    }
    return worldSchema.parse(world);
  });

export const initializeUniverse = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => worldSchema.parse(data))
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("write_universe", {
      p_user: context.userId,
      p_world: toJson(storagePayload(data)),
      p_import: true,
    });
    if (error) {
      console.error("Universe import", error.message);
      throw new Error("Не удалось перенести сказки. Данные на устройстве сохранены.");
    }
    return { ok: true };
  });

export const savePreferences = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ child: childSchema.optional(), voice: voiceSchema.optional() }).parse(data),
  )
  .handler(async ({ context, data }) => {
    if (data.child) {
      const { error } = await context.supabase
        .from("child_profiles")
        .update({ data: toJson(data.child) })
        .eq("user_id", context.userId);
      if (error) throw new Error("Не удалось сохранить профиль");
    }
    if (data.voice) {
      const { error } = await context.supabase
        .from("voice_profiles")
        .update({ data: toJson(data.voice) })
        .eq("user_id", context.userId);
      if (error) throw new Error("Не удалось сохранить запись");
    }
    return { ok: true };
  });
