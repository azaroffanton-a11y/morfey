import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
export type { GeneratedStory } from "./story-generation";

export const generateStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { generateOwnedStory } = await import("./story-generation.server");
    return generateOwnedStory(context);
  });
