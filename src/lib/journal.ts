import { z } from "zod";
import { knowledgeItems } from "./knowledge";
import { dayKey, messageText, type ParentMessage } from "./parent-chat";
import type { UniverseState } from "./types";
import { plainMorfeyText } from "./plain-text";

export const voiceTranscriptSchema = z.array(
  z.object({
    role: z.enum(["user", "assistant"]),
    text: z.string(),
    createdAt: z.string().datetime({ offset: true }),
  }),
);
export type VoiceLine = z.infer<typeof voiceTranscriptSchema>[number];
export type JournalVoice = {
  id: string;
  caller_text: string;
  created_at: string;
  transcript: VoiceLine[];
};
export type JournalRequest = {
  id: string;
  status: string;
  story_id: string | null;
  creating_at: string | null;
  finished_at: string | null;
  playback_outcome: string | null;
};
export type JournalEntry = {
  id: string;
  date: string;
  author: "child" | "sphere" | "parent";
  text: string;
  kind: "dialogue" | "story" | "event";
  message?: ParentMessage;
};

// Only actual provider transcript deltas enter this journal, never planned replies.
export function appendVoiceLine(
  lines: VoiceLine[],
  role: VoiceLine["role"],
  text: string,
  date: string,
  newTurn = false,
) {
  // Input/output deltas can arrive interleaved, even in the middle of a word.
  const last = [...lines].reverse().find((line) => line.role === role);
  if (last && !newTurn) last.text += text;
  else lines.push({ role, text, createdAt: date });
}

// Reply text the provider wrote but the caller never heard leaves the journal.
export function dropUnheardSpeech(lines: VoiceLine[], unheard: string) {
  if (!unheard) return;
  const last = [...lines].reverse().find((line) => line.role === "assistant");
  if (!last || !last.text.endsWith(unheard)) return;
  const index = lines.indexOf(last);
  last.text = last.text.slice(0, -unheard.length);
  if (!last.text.trim()) lines.splice(index, 1);
}

export function buildJournal(
  messages: ParentMessage[],
  voices: JournalVoice[],
  requests: JournalRequest[],
  world: UniverseState,
): JournalEntry[] {
  const entries: JournalEntry[] = messages
    .filter((m) => messageText(m).trim())
    .map((m) => ({
      id: m.id,
      date: m.metadata?.createdAt ?? "1970-01-01T00:00:00Z",
      author: m.role === "user" ? "parent" : "sphere",
      text: messageText(m),
      kind: "dialogue",
      message: m,
    }));
  for (const voice of voices) {
    // Older calls contain caller text only. Never reconstruct missing Sphere words.
    const lines = voice.transcript.length
      ? voice.transcript
      : voice.caller_text.trim()
        ? [{ role: "user" as const, text: voice.caller_text, createdAt: voice.created_at }]
        : [];
    lines.forEach((line, index) => {
      if (line.text.trim())
        entries.push({
          id: `voice-${voice.id}-${index}`,
          date: line.createdAt,
          author: line.role === "user" ? "child" : "sphere",
          text: line.text,
          kind: "dialogue",
        });
    });
  }
  for (const story of world.stories)
    entries.push({
      id: `story-${story.id}`,
      date: story.createdAt,
      author: "sphere",
      text: `${story.title}\n\n${story.scenes.map((scene) => scene.text).join("\n\n")}`,
      kind: "story",
    });
  for (const request of requests) {
    if (request.creating_at)
      entries.push({
        id: `creating-${request.id}`,
        date: request.creating_at,
        author: "sphere",
        text: "Сказка готовится.",
        kind: "event",
      });
    if (request.finished_at)
      entries.push({
        id: `finished-${request.id}`,
        date: request.finished_at,
        author: "sphere",
        text:
          request.playback_outcome === "completed"
            ? "Сказка рассказана. Спокойной ночи."
            : request.playback_outcome === "stopped"
              ? "Рассказ сказки остановлен."
              : "Прослушивание сказки завершено.",
        kind: "event",
      });
  }
  // Memory additions are logged as bare events: what was saved is on the memory page.
  // Tags saved together (one conversation, one command) share a moment and one line.
  const added = new Map<string, { date: string; category: "fact" | "interest"; count: number }>();
  for (const tag of world.knowledge ?? []) {
    if (!tag.addedAt || tag.source === "introduction" || tag.category === "rule") continue;
    const id = `memory-${tag.category}-${tag.addedAt}`;
    const group = added.get(id);
    if (group) group.count++;
    else added.set(id, { date: tag.addedAt, category: tag.category, count: 1 });
  }
  for (const [id, group] of added)
    entries.push({
      id,
      date: group.date,
      author: "sphere",
      text:
        group.category === "fact"
          ? group.count > 1
            ? "Добавлены факты в память."
            : "Добавлен факт в память."
          : group.count > 1
            ? "Добавлены интересы в память."
            : "Добавлен интерес в память.",
      kind: "event",
    });
  return entries.map((entry) => entry.author === "sphere"
    ? { ...entry, text: plainMorfeyText(entry.text) }
    : entry).sort(
    (a, b) => Date.parse(a.date) - Date.parse(b.date) || a.id.localeCompare(b.id),
  );
}

export type MemoryTerm = {
  text: string;
  kind: "child" | "world";
  category?: "fact" | "interest";
};
export function memoryTerms(world: UniverseState): MemoryTerm[] {
  const terms: MemoryTerm[] = [];
  const seen = new Set<string>();
  const add = (text: string, category: "fact" | "interest") => {
    const clean = text.trim();
    const key = clean.toLocaleLowerCase("ru");
    if (clean.length < 3 || seen.has(key)) return;
    seen.add(key);
    terms.push({ text: clean, kind: "child", category });
  };
  for (const tag of knowledgeItems(world)) add(tag.text, tag.category);
  return terms.sort((a, b) => b.text.length - a.text.length);
}

export function highlightMemory(
  text: string,
  terms: MemoryTerm[],
): { text: string; kind?: MemoryTerm["kind"]; category?: MemoryTerm["category"] }[] {
  if (!terms.length) return [{ text }];
  const escaped = terms.map((term) => term.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}_])(?:${escaped.join("|")})(?![\\p{L}\\p{N}_])`,
    "giu",
  );
  const result: { text: string; kind?: MemoryTerm["kind"]; category?: MemoryTerm["category"] }[] =
    [];
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > cursor) result.push({ text: text.slice(cursor, match.index) });
    const term = terms.find(
      (item) => item.text.toLocaleLowerCase("ru") === match[0].toLocaleLowerCase("ru"),
    );
    result.push(
      term
        ? {
            text: match[0],
            kind: term.kind,
            ...(term.category ? { category: term.category } : {}),
          }
        : { text: match[0] },
    );
    cursor = match.index + match[0].length;
  }
  if (cursor < text.length) result.push({ text: text.slice(cursor) });
  return result;
}

export const JOURNAL_PAGE = 40;

// The journal opens on its latest entries. `anchor` is the oldest entry on screen, so later
// arrivals extend the window; `earlier` is where the next step back begins.
export function journalWindow(entries: JournalEntry[], anchor: string | null, page = JOURNAL_PAGE) {
  const found = anchor ? entries.findIndex((entry) => entry.id === anchor) : -1;
  const start = found >= 0 ? found : Math.max(0, entries.length - page);
  return { start, visible: entries.slice(start), earlier: Math.max(0, start - page) };
}

export function journalDays(entries: JournalEntry[]) {
  const days: { key: string; date: string; entries: JournalEntry[] }[] = [];
  for (const entry of entries) {
    const key = dayKey(entry.date);
    const last = days.at(-1);
    if (last?.key === key) last.entries.push(entry);
    else days.push({ key, date: entry.date, entries: [entry] });
  }
  return days;
}
