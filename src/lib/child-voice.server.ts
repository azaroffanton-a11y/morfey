import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { childRealityContext, knowledgeContext, worldWithKnowledge } from "./knowledge";
import { worldSchema } from "./world-schema";
import { parentContext } from "./parent-chat";
import { readParentMessages } from "./parent-chat.server";
import { voiceContext, type VoiceNote } from "./child-voice";
import { voiceTranscriptSchema } from "./journal";
import type { RecentVoiceDialogue } from "./child-conversation";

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

export async function readRecentVoiceDialogue(
  client: SupabaseClient<Database>,
  owner: string,
): Promise<RecentVoiceDialogue[]> {
  const { data, error } = await client
    .from("child_voice_sessions")
    .select("id,created_at,transcript")
    .eq("user_id", owner)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(8);
  if (error) throw new Error("Не удалось вспомнить недавние вопросы Сферы.");
  return [...(data ?? [])].reverse().flatMap((call) => {
    const parsed = voiceTranscriptSchema.safeParse(call.transcript);
    if (!parsed.success || !parsed.data.length) return [];
    return [
      {
        id: call.id,
        date: call.created_at,
        source: "dialogue_only" as const,
        lines: parsed.data
          .filter((line) => line.text.trim())
          .map(({ role, text }) => ({ role, text })),
      },
    ];
  });
}

export async function readVoiceContext(client: SupabaseClient<Database>, owner: string) {
  const [notes, parents, result, recentDialogue] = await Promise.all([
    readVoiceNotes(client, owner),
    readParentMessages(client, owner),
    client.rpc("read_universe"),
    readRecentVoiceDialogue(client, owner),
  ]);
  if (result.error) throw new Error("Не удалось вспомнить ваш мир.");
  const world = result.data
    ? worldWithKnowledge(worldSchema.parse({ ...(result.data as object), job: null }))
    : null;
  return {
    child: world?.child ?? null,
    reality: world ? childRealityContext(world) : null,
    currentKnowledge: world ? knowledgeContext(world) : null,
    parentNotes: parentContext(parents),
    voiceNotes: voiceContext(notes),
    recentDialogue,
    recentStories:
      world?.stories
        .slice(0, 6)
        .map(
          (story) =>
            `${story.title}\n${story.summary}\n${story.scenes[0]?.text.slice(0, 350) ?? ""}`,
        ) ?? [],
    universe: world
      ? { characters: world.characters, locations: world.locations, artifacts: world.artifacts }
      : null,
  };
}
