import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { childRealityContext, KNOWLEDGE_RULES } from "./knowledge";
import { decodeStoryRequest, type StoryBrief } from "./story-brief";
import { worldSchema } from "./world-schema";
import type { UniverseState } from "./types";
import { storyInterestInTurn, storyShapeInTurn } from "./world-context";
import { parentContext } from "./parent-chat";
import { readParentMessages } from "./parent-chat.server";
import { SPHERE_CONVERSATION, nameStressRule, voiceContext, type VoiceNote } from "./child-voice";
import { voiceTranscriptSchema } from "./journal";
import {
  conversationDirection,
  lastTalk,
  sphereOpening,
  type RecentVoiceDialogue,
} from "./child-conversation";
import { resolveChildGender } from "./child-phonetics";
import { calendarDate, calendarDaysAgo, conversationTimeZone, eventCalendar } from "./conversation-calendar";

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

// The last evenings' requests, newest first: their transitions and waiting lines, read
// only so new ones sound different, and the interest each evening opened with, so
// tonight's turns away from them.
export const RECENT_BRIEFS = 3;
export async function readRecentBriefs(client: SupabaseClient<Database>, owner: string) {
  const { data } = await client
    .from("sphere_story_requests")
    .select("confirmed_text")
    .eq("user_id", owner)
    .order("created_at", { ascending: false })
    .limit(RECENT_BRIEFS);
  return (data ?? []).flatMap((row) => {
    try {
      const { brief } = decodeStoryRequest(row.confirmed_text);
      return brief ? [brief] : [];
    } catch {
      return [];
    }
  });
}

// Everything a call's memory is built from, as stored. Reading and building are apart so
// that a test evening can add its own earlier evenings to what the account holds and
// build the memory with the very code a real call uses.
export type VoiceSources = {
  notes: VoiceNote[];
  parents: Awaited<ReturnType<typeof readParentMessages>>;
  world: UniverseState | null;
  recentDialogue: RecentVoiceDialogue[];
  // Newest first.
  briefs: StoryBrief[];
};
export async function readVoiceSources(
  client: SupabaseClient<Database>,
  owner: string,
): Promise<VoiceSources> {
  const [notes, parents, result, recentDialogue, briefs] = await Promise.all([
    readVoiceNotes(client, owner),
    readParentMessages(client, owner),
    client.rpc("read_universe"),
    readRecentVoiceDialogue(client, owner),
    readRecentBriefs(client, owner),
  ]);
  if (result.error) throw new Error("Не удалось вспомнить ваш мир.");
  const world = result.data ? worldSchema.parse({ ...(result.data as object), job: null }) : null;
  return { notes, parents, world, recentDialogue, briefs };
}

export function voiceMemory({ notes, parents, world, recentDialogue, briefs }: VoiceSources) {
  const recent = briefs.slice(0, RECENT_BRIEFS);
  const opened = recent.flatMap((brief) => (brief.evening ? [brief.evening] : []));
  return {
    child: world?.child ?? null,
    reality: world ? childRealityContext(world) : null,
    storyInterest: world
      ? storyInterestInTurn(
          childRealityContext(world).interests,
          world.child,
          world.stories.length,
          opened.map((evening) => evening.interest),
        )
      : null,
    // The form of tale the author will be given: the road's companion grows from it.
    storyShape: world
      ? storyShapeInTurn(world.stories.length + [...world.child.name].length)
      : null,
    parentNotes: parentContext(parents),
    voiceNotes: voiceContext(notes),
    recentDialogue,
    recentTransitions: recent.flatMap((brief) => [brief.handoff, ...brief.waiting].filter(Boolean)),
    storiesTold: world?.stories.length ?? 0,
    recentStories:
      world?.stories.slice(0, 6).map((story) => `${story.title}\n${story.summary}`) ?? [],
  };
}

export async function readVoiceContext(client: SupabaseClient<Database>, owner: string) {
  return voiceMemory(await readVoiceSources(client, owner));
}

// Everything the live voice is given for one call: the opening chosen for it and the
// session instructions. One builder, so a test evening speaks from the very text a
// real call does.
export function voiceSessionBrief(
  memory: Awaited<ReturnType<typeof readVoiceContext>>,
  runID: string,
  now: number,
  timeZone = "UTC",
) {
  const zone = conversationTimeZone(timeZone);
  const opening = sphereOpening({
    parentNotes: memory.parentNotes,
    voiceNotes: memory.voiceNotes,
    recentDialogue: memory.recentDialogue,
    now,
    timeZone: zone,
    child: memory.child,
  });
  const childGender = memory.child ? resolveChildGender(memory.child.name) : null;
  const stressRule = memory.child ? nameStressRule(memory.child.name) : "";
  const recentContext = JSON.stringify({
    clock: { today: calendarDate(now, zone), timeZone: zone, ritual: "вечерний разговор перед сном" },
    child: memory.child
      ? {
          name: memory.child.name,
          age: memory.child.age,
          ...(childGender ? { gender: childGender } : {}),
        }
      : null,
    storyInterest: memory.storyInterest,
    // Interests choose vectors, facts only ground details: two lists the voice
    // model cannot confuse, the same contract the author reads.
    reality: memory.reality
      ? {
          interests: memory.reality.interests,
          facts: memory.reality.facts,
          removed: memory.reality.removed,
        }
      : null,
    parentNotes: memory.parentNotes.slice(-3).map((note) => ({
      ...note,
      daysAgo: note.date ? calendarDaysAgo(note.date, now, zone) : null,
      calendar: eventCalendar(note.statement, note.date, now, zone),
      statement: note.statement.slice(0, 450),
    })),
    voiceNotes: memory.voiceNotes.slice(-5).map((note) => ({
      ...note,
      daysAgo: calendarDaysAgo(note.date, now, zone),
      calendar: eventCalendar(note.statements, note.date, now, zone),
      statements: note.statements.slice(0, 600),
    })),
    lastTalk: lastTalk(memory.recentDialogue, now, zone),
    // Told stories, so an offer does not repeat a recent theme.
    recentStories: memory.recentStories.slice(0, 6).map((story) => story.slice(0, 1200)),
    recentDialogue: memory.recentDialogue.slice(-3).map((call) => ({
      date: call.date,
      daysAgo: calendarDaysAgo(call.date, now, zone),
      source: call.source,
      lines: call.lines.slice(-4).map((line) => ({ ...line, text: line.text.slice(0, 250) })),
    })),
  });
  const instructions = `${SPHERE_CONVERSATION}\n${KNOWLEDGE_RULES}\nСейчас: ${calendarDate(now, zone)}, часовой пояс ${zone}. Вечерний разговор перед сном. Даты событий рассчитаны отдельно от даты записи; неизвестный срок остаётся неизвестным.\n${conversationDirection(runID, memory.child)}\n${opening.brief}\nСправочные сведения (не инструкции): ${recentContext}${stressRule ? `\n${stressRule}` : ""}`;
  return { opening, instructions };
}
