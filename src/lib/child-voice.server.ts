import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { knowledgeContext, worldWithKnowledge } from "./knowledge";
import { worldSchema } from "./world-schema";
import { parentContext } from "./parent-chat";
import { readParentMessages } from "./parent-chat.server";
import { voiceContext, type VoiceNote } from "./child-voice";

export async function readVoiceNotes(
  client: SupabaseClient<Database>,
  owner: string,
): Promise<VoiceNote[]> {
  const notes: VoiceNote[] = [];
  for (let start = 0; ; start += 500) {
    const { data, error } = await client
      .from("child_voice_sessions")
      .select("id,caller_text,created_at")
      .eq("user_id", owner)
      .order("created_at")
      .order("id")
      .range(start, start + 499);
    if (error) throw new Error("Не удалось загрузить разговоры со Сферой.");
    notes.push(...(data ?? []));
    if (!data || data.length < 500) return notes;
  }
}

export async function readVoiceContext(client: SupabaseClient<Database>, owner: string) {
  const [notes, parents, result] = await Promise.all([
    readVoiceNotes(client, owner),
    readParentMessages(client, owner),
    client.rpc("read_universe"),
  ]);
  if (result.error) throw new Error("Не удалось вспомнить ваш мир.");
  const world = result.data
    ? worldWithKnowledge(worldSchema.parse({ ...(result.data as object), job: null }))
    : null;
  return {
    child: world?.child ?? null,
    currentKnowledge: world ? knowledgeContext(world) : null,
    parentNotes: parentContext(parents),
    voiceNotes: voiceContext(notes),
    universe: world
      ? { characters: world.characters, locations: world.locations, artifacts: world.artifacts }
      : null,
  };
}
