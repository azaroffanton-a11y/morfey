import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { childRealityContext } from "./knowledge";
import { decodeStoryRequest } from "./story-brief";
import { worldSchema } from "./world-schema";
import { storyInterestInTurn, storyShapeInTurn } from "./world-context";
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
      .select("id,caller_text,created_at,context_notes")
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

// The last evenings' requests: their transitions and waiting lines, read only so new
// ones sound different, and the interest and familiar place each evening opened with
// (newest first), so tonight's pair turns away from them.
export async function readRecentEvenings(client: SupabaseClient<Database>, owner: string) {
  const { data } = await client
    .from("sphere_story_requests")
    .select("confirmed_text")
    .eq("user_id", owner)
    .order("created_at", { ascending: false })
    .limit(3);
  const briefs = (data ?? []).flatMap((row) => {
    try {
      const { brief } = decodeStoryRequest(row.confirmed_text);
      return brief ? [brief] : [];
    } catch {
      return [];
    }
  });
  return {
    transitions: briefs.flatMap((brief) => [brief.handoff, ...brief.waiting].filter(Boolean)),
    opened: briefs.flatMap((brief) => (brief.evening ? [brief.evening] : [])),
  };
}

export async function readVoiceContext(client: SupabaseClient<Database>, owner: string) {
  const [notes, parents, result, recentDialogue, evenings] = await Promise.all([
    readVoiceNotes(client, owner),
    readParentMessages(client, owner),
    client.rpc("read_universe"),
    readRecentVoiceDialogue(client, owner),
    readRecentEvenings(client, owner),
  ]);
  if (result.error) throw new Error("Не удалось вспомнить ваш мир.");
  const world = result.data ? worldSchema.parse({ ...(result.data as object), job: null }) : null;
  return {
    child: world?.child ?? null,
    reality: world ? childRealityContext(world) : null,
    storyInterest: world
      ? storyInterestInTurn(
          childRealityContext(world).interests,
          world.child,
          world.stories.length,
          evenings.opened.map((evening) => evening.interest),
        )
      : null,
    // The familiar place the last evening opened in: tonight's is another.
    lastStart: evenings.opened[0]?.start,
    // The same form of event the author will be given for this story.
    storyShape: world
      ? storyShapeInTurn(world.stories.length + [...world.child.name].length)
      : null,
    parentNotes: parentContext(parents),
    voiceNotes: voiceContext(notes),
    recentDialogue,
    recentTransitions: evenings.transitions,
    storiesTold: world?.stories.length ?? 0,
    recentStories:
      world?.stories.slice(0, 6).map((story) => `${story.title}\n${story.summary}`) ?? [],
  };
}
