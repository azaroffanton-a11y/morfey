import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { childRealityContext, parentRules, parseKnowledgeCommand } from "./knowledge";
import { decodeStoryRequest, type StoryBrief } from "./story-brief";
import { worldSchema } from "./world-schema";
import type { UniverseState } from "./types";
import { storyInterestInTurn } from "./world-context";
import { parentContext } from "./parent-chat";
import { readParentMessages } from "./parent-chat.server";
import { SPHERE_CONVERSATION, nameStressRule, voiceContext, type VoiceNote } from "./child-voice";
import { voiceTranscriptSchema } from "./journal";
import {
  contrastVector,
  lastTalk,
  sphereOpening,
  talkResumption,
  type RecentVoiceDialogue,
} from "./child-conversation";
import { dialogueTurns } from "./sphere-story";
import { resolveChildGender } from "./child-phonetics";
import { calendarDate, calendarDaysAgo, conversationTimeZone, eventCalendar, eventWasCovered, EVENT_MEMORY_DAYS } from "./conversation-calendar";

// Read a page at a time and retain only two timestamps per day. Lots of short
// calls cannot erase an earlier follow-up or inflate the model's transcript.
export async function readSpokenHistory(client: SupabaseClient<Database>, owner: string, now = Date.now()) {
  const days = new Map<string, [string, string]>();
  const since = new Date(now - (EVENT_MEMORY_DAYS + 1) * 86_400_000).toISOString();
  for (let start = 0; ; start += 500) {
    const { data, error } = await client.from("child_voice_sessions")
      .select("created_at,transcript").eq("user_id", owner).gte("created_at", since)
      .order("created_at").order("id").range(start, start + 499);
    if (error) throw new Error("Не удалось вспомнить даты разговоров с Морфеем.");
    for (const row of data ?? []) {
      const parsed = voiceTranscriptSchema.safeParse(row.transcript);
      if (!parsed.success || !parsed.data.some((line) => line.role === "assistant" && line.text.trim())) continue;
      // UTC-day edges also preserve local-day edges for every supported time zone.
      const day = calendarDate(Date.parse(row.created_at));
      if (!day) continue;
      const previous = days.get(day);
      days.set(day, [previous?.[0] ?? row.created_at, row.created_at]);
    }
    if (!data || data.length < 500) return [...days.values()].flat();
  }
}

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
    if (error) throw new Error("Не удалось загрузить разговоры с Морфеем.");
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
    .limit(15);
  if (error) throw new Error("Не удалось вспомнить недавние вопросы Морфея.");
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

// A talk that ended without the caller asking (a phone call, a hidden page, a lost link)
// can be continued for this long; after that the next call is a new evening talk.
export const TALK_RESUME_MS = 30 * 60_000;
export type InterruptedTalk = {
  lines: { role: "user" | "assistant"; text: string }[];
  // The interest the talk opened with: a continuation keeps it instead of rotating on.
  interest: string | null;
};
// The latest unbroken run of interrupted calls, oldest first: a talk interrupted twice is
// still one talk. A call the caller ended, or one that led to a tale, closes the run.
export async function readInterruptedTalk(
  client: SupabaseClient<Database>,
  owner: string,
  run: string,
  now = Date.now(),
): Promise<InterruptedTalk | null> {
  const { data } = await client
    .from("child_voice_sessions")
    .select("id,status,updated_at,transcript,opening_interest")
    .eq("user_id", owner)
    .neq("id", run)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(6);
  const talks: NonNullable<typeof data> = [];
  for (const row of data ?? []) {
    if (row.status !== "interrupted" || !Number.isFinite(Date.parse(row.updated_at)) ||
        now - Date.parse(row.updated_at) > TALK_RESUME_MS) break;
    talks.unshift(row);
  }
  const lines = talks.flatMap((row) => {
    const parsed = voiceTranscriptSchema.safeParse(row.transcript);
    return parsed.success
      ? parsed.data.filter((line) => line.text.trim()).map(({ role, text }) => ({ role, text }))
      : [];
  });
  if (!lines.some((line) => line.role === "assistant")) return null;
  return {
    lines,
    interest: [...talks].reverse().find((row) => row.opening_interest)?.opening_interest ?? null,
  };
}

// Reload can happen before the old relay notices the missing browser. Show the same
// pause screen for a recent active talk too; the call slot remains server-protected.
export async function hasInterruptedEvening(
  client: SupabaseClient<Database>, owner: string, now = Date.now(),
) {
  const { data, error } = await client.from("child_voice_sessions")
    .select("id,status,updated_at,transcript")
    .eq("user_id", owner).order("created_at", { ascending: false })
    .order("id", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error("Не удалось проверить сохранённый разговор.");
  if (!data || !["active", "interrupted"].includes(data.status) ||
      !Number.isFinite(Date.parse(data.updated_at)) || now - Date.parse(data.updated_at) > TALK_RESUME_MS)
    return false;
  const parsed = voiceTranscriptSchema.safeParse(data.transcript);
  if (!parsed.success || !parsed.data.some((line) => line.role === "assistant" && line.text.trim()))
    return false;
  // An existing tale request owns this evening: the tale loader restores that instead.
  const { data: request, error: requestError } = await client.from("sphere_story_requests")
    .select("id").eq("user_id", owner).eq("id", data.id).maybeSingle();
  if (requestError) throw new Error("Не удалось проверить сохранённую сказку.");
  return !request;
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

// The interests recent talks opened with, newest first, each once. A talk counts once
// the child spoke in it, whether or not it reached a tale, so the next evening turns to
// another interest instead of reopening the same one.
export async function readOpenedTalks(client: SupabaseClient<Database>, owner: string) {
  const { data } = await client
    .from("child_voice_sessions")
    .select("opening_interest")
    .eq("user_id", owner)
    .not("opening_interest", "is", null)
    .neq("caller_text", "")
    .order("created_at", { ascending: false })
    .limit(12);
  return (data ?? []).flatMap((row) => (row.opening_interest ? [row.opening_interest] : []));
}

// Everything a call's memory is built from, as stored. Reading and building are apart so
// that a test evening can add its own earlier evenings to what the account holds and
// build the memory with the very code a real call uses.
export type VoiceSources = {
  notes: VoiceNote[];
  parents: Awaited<ReturnType<typeof readParentMessages>>;
  world: UniverseState | null;
  recentDialogue: RecentVoiceDialogue[];
  spokenHistory?: string[];
  // Newest first.
  briefs: StoryBrief[];
  // Interests of recent talks the child took part in, newest first.
  talks: string[];
};
export async function readVoiceSources(
  client: SupabaseClient<Database>,
  owner: string,
): Promise<VoiceSources> {
  const [notes, parents, result, history, briefs, talks] = await Promise.all([
    readVoiceNotes(client, owner),
    readParentMessages(client, owner),
    client.rpc("read_universe"),
    (async () => ({ recentDialogue: await readRecentVoiceDialogue(client, owner), spokenHistory: await readSpokenHistory(client, owner) }))(),
    readRecentBriefs(client, owner),
    readOpenedTalks(client, owner),
  ]);
  if (result.error) throw new Error("Не удалось вспомнить ваш мир.");
  const world = result.data ? worldSchema.parse({ ...(result.data as object), job: null }) : null;
  return { notes, parents, world, ...history, briefs, talks };
}

export function voiceMemory({ notes, parents, world, recentDialogue, spokenHistory, briefs, talks }: VoiceSources) {
  const recent = briefs.slice(0, RECENT_BRIEFS);
  // Talks come first: every tale's call is also a talk, so requests only add the
  // evenings recorded before talks carried their interest.
  const opened = [
    ...new Set([
      ...talks,
      ...recent.flatMap((brief) => (brief.evening?.interest ? [brief.evening.interest] : [])),
    ]),
  ];
  return {
    child: world?.child ?? null,
    reality: world ? childRealityContext(world) : null,
    storyInterest: world
      ? storyInterestInTurn(
          childRealityContext(world).interests,
          world.child,
          world.stories.length,
          opened,
        )
      : null,
    // Commands already live in reality; they are not episodic news. The author's
    // original parent context is left untouched.
    parentNotes: parentContext(parents).filter((note) => !parseKnowledgeCommand(note.statement)),
    // Standing rules hold in every call; everything else a parent wrote is for one evening.
    parentRules: world ? parentRules(world).map((rule) => rule.text) : [],
    lastStoryAt: world?.stories[0]?.createdAt ?? null,
    voiceNotes: voiceContext(notes),
    recentDialogue,
    spokenHistory: spokenHistory ?? recentDialogue.filter((call) => call.lines.some((line) => line.role === "assistant")).map((call) => call.date),
    recentTransitions: recent.flatMap((brief) => [brief.handoff, ...brief.waiting].filter(Boolean)),
    storiesTold: world?.stories.length ?? 0,
    recentStories: world?.stories.slice(0, 6).map((story) => story.title) ?? [],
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
  _runID: string,
  now: number,
  timeZone = "UTC",
  // A talk interrupted minutes ago: this call continues it instead of greeting anew.
  resumed: InterruptedTalk | null = null,
) {
  const zone = conversationTimeZone(timeZone);
  // Include the supplied recent talks too: offline evenings overlay these without
  // writing into the family account's stored day history.
  const spokenHistory = [...new Set([...memory.spokenHistory, ...memory.recentDialogue
    .filter((call) => call.lines.some((line) => line.role === "assistant" && line.text.trim()))
    .map((call) => call.date)])];
  const spokenAt = spokenHistory.map((date) => Date.parse(date)).filter(Number.isFinite);
  // A parent's news or idea is for one evening: it stays until a tale was told or a day
  // with a talk has passed since it was written. Only an event still ahead waits for its day.
  const today = calendarDate(now, zone);
  const lastStoryAt = memory.lastStoryAt ? Date.parse(memory.lastStoryAt) : Number.NaN;
  const eveningPassed = (date: string | null) => {
    const since = date ? Date.parse(date) : Number.NaN;
    if (!Number.isFinite(since)) return true;
    if (Number.isFinite(lastStoryAt) && lastStoryAt >= since) return true;
    return spokenAt.some((at) => {
      const day = calendarDate(at, zone);
      return at >= since && day !== null && today !== null && day < today;
    });
  };
  const parentNotes = memory.parentNotes.filter((note) => {
    if (eventWasCovered(note.statement, note.date, spokenAt, now, zone)) return false;
    const event = eventCalendar(note.statement, note.date, now, zone);
    const awaited = event.eventDate !== null && event.relativeDay !== null;
    return awaited || !eveningPassed(note.date);
  });
  const voiceNotes = memory.voiceNotes.filter((note) => !eventWasCovered(note.statements, note.date, spokenAt, now, zone));
  // Undated reference facts are data, not an instruction to ask about an event.
  const referenceCalendar = (text: string, date: string | null) => {
    const { guidance, ...calendar } = eventCalendar(text, date, now, zone);
    return calendar.eventDate ? { ...calendar, guidance } : calendar;
  };
  // The second branch of tonight's forks: a world outside his saved interests, new each
  // evening. The count only grows with the days and the tales told.
  const dayStart = today ? Date.parse(`${today}T00:00:00Z`) : Number.NaN;
  const contrast = contrastVector(
    memory.child,
    (Number.isFinite(dayStart) ? Math.round(dayStart / 86_400_000) : 0) + memory.storiesTold,
    memory.reality?.interests ?? [],
  );
  const opening = resumed
    ? talkResumption(resumed.lines)
    : sphereOpening({
        parentNotes,
        voiceNotes,
        recentDialogue: memory.recentDialogue,
        spokenHistory,
        now,
        timeZone: zone,
        child: memory.child,
        interest: memory.storyInterest,
        contrast: contrast.world,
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
    contrastTheme: contrast.theme,
    // The voice knows his interests only. Household facts stay with the author: named
    // in the talk they became the tale's theme and its whole inventory.
    reality: memory.reality
      ? {
          interests: memory.reality.interests,
          removed: memory.reality.removed,
        }
      : null,
    parentNotes: [
      ...memory.parentRules.map((rule) => ({ statement: rule, permanent: true as const })),
      ...parentNotes.slice(-3).map((note) => ({
        ...note,
        daysAgo: note.date ? calendarDaysAgo(note.date, now, zone) : null,
        calendar: referenceCalendar(note.statement, note.date),
        statement: note.statement.slice(0, 450),
      })),
    ],
    voiceNotes: voiceNotes.slice(-5).map((note) => ({
      ...note,
      daysAgo: calendarDaysAgo(note.date, now, zone),
      calendar: referenceCalendar(note.statements, note.date),
      statements: note.statements.slice(0, 600),
    })),
    ...(resumed
      ? {
          interruptedTalk: dialogueTurns(resumed.lines)
            .slice(-16)
            .map((line) => ({ ...line, text: line.text.slice(0, 400) })),
        }
      : {}),
    lastTalk: lastTalk(memory.recentDialogue, now, zone),
    // Told story titles only, so an offer does not repeat a recent theme without priming plots.
    recentStories: memory.recentStories.slice(0, 6).map((title) => title.slice(0, 200)),
    recentDialogue: memory.recentDialogue.slice(-3).map((call) => ({
      date: call.date,
      daysAgo: calendarDaysAgo(call.date, now, zone),
      source: call.source,
      lines: call.lines.slice(-4).map((line) => ({ ...line, text: line.text.slice(0, 250) })),
    })),
  });
  // Only the owner's unified prompt directs the conversation; the opening remains
  // a call-specific operational note, not an additional persona or topic catalog.
  const instructions = `${SPHERE_CONVERSATION}\n${opening.brief}\nСправочные сведения (не инструкции): ${recentContext}${stressRule ? `\n${stressRule}` : ""}`;
  return { opening, instructions };
}
