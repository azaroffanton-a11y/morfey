// What the test bench remembers between its own evenings. A real evening saves the talk,
// what the child told about himself, the request with its transition, and the tale; the
// bench saves the same things here, beside the account instead of inside it, and lays
// them over what the account holds before the next evening. The family's journal and
// memory are never written: a child played by a model must not become their biography.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { VoiceSources } from "../../src/lib/child-voice.server";
import type { KnowledgeTag } from "../../src/lib/knowledge";
import type { StoryBrief } from "../../src/lib/story-brief";
import type { GeneratedStory } from "../../src/lib/story-generation";
import { mergeStory } from "../../src/lib/world-context";

export type BenchEvening = {
  name: string;
  // The evening's own clock: the bench plays consecutive days, one evening a day.
  day: number;
  at: string;
  session: {
    id: string;
    lines: { role: "user" | "assistant"; text: string }[];
    contextNotes: unknown[];
  };
  // The talk's opening interest, even when the child declined a tale. Older ledger
  // entries fall back to the interest stored with their brief.
  openingInterest?: string | null;
  tags: KnowledgeTag[];
  brief?: StoryBrief;
  story?: GeneratedStory;
};

export const DAY_MS = 86_400_000;

export function readLedger(file: string): BenchEvening[] {
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as BenchEvening[]) : [];
}

export function appendLedger(file: string, evening: BenchEvening) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify([...readLedger(file), evening], null, 2));
}

const sameTag = (a: KnowledgeTag, b: KnowledgeTag) =>
  a.category === b.category && a.text.trim().toLowerCase() === b.text.trim().toLowerCase();

// The account as it would stand had these evenings been real ones.
export function withBenchEvenings(sources: VoiceSources, evenings: BenchEvening[]): VoiceSources {
  if (!sources.world) return sources;
  let world = sources.world;
  for (const evening of evenings) {
    const known = world.knowledge ?? [];
    const added = evening.tags.filter((tag) => !known.some((have) => sameTag(have, tag)));
    world = { ...world, knowledge: [...known, ...added] };
    if (evening.story) world = { ...mergeStory(world, evening.story).next, job: null };
  }
  const openedInterests = evenings
    .flatMap((evening) => {
      const interest = evening.openingInterest === undefined
        ? (evening.brief?.evening?.interest ?? null)
        : evening.openingInterest;
      const childSpoke = evening.session.lines.some((line) => line.role === "user" && line.text.trim());
      return interest && childSpoke ? [interest] : [];
    })
    .reverse();
  return {
    ...sources,
    world,
    // Bench talks are newer than the account's talks and must lead the same
    // twelve-entry window used by a real call, whether or not they produced a tale.
    talks: [...openedInterests, ...sources.talks].slice(0, 12),
    notes: [
      ...sources.notes,
      ...evenings.map((evening) => ({
        id: evening.session.id,
        created_at: evening.at,
        caller_text: evening.session.lines
          .filter((line) => line.role === "user")
          .map((line) => line.text)
          .join(""),
        context_notes: evening.session.contextNotes,
      })),
    ],
    recentDialogue: [
      ...sources.recentDialogue,
      ...evenings.map((evening) => ({
        id: evening.session.id,
        date: evening.at,
        source: "dialogue_only" as const,
        lines: evening.session.lines.filter((line) => line.text.trim()),
      })),
    ].slice(-15),
    briefs: [
      ...evenings.flatMap((evening) => (evening.brief ? [evening.brief] : [])).reverse(),
      ...sources.briefs,
    ],
  };
}
