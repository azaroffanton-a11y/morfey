import { childRealityContext, memoryTags } from "./knowledge";
import type { GeneratedStory } from "./story-generation";
import type { Story, UniverseState } from "./types";
import type { StoryBrief } from "./story-brief";
import { curiosityVectors } from "./child-conversation";

const uid = () => Math.random().toString(36).slice(2, 10);

// Shared by the author and voice offer: only interests and profile calibration,
// never possessions, family facts or recorded real-life places. Tonight's vector is
// always one of the child's own interests: the first in turn that did not lead any of
// the last three evenings (`recent`, newest first, as recorded with their requests).
// When every interest led one of them, the one that led longest ago returns.
// Neighbouring worlds suited to his age and name lead only while he has no interests
// yet; otherwise they are offered as the second branch of the opening fork.
export const RECENT_EVENINGS = 3;
export function storyInterestInTurn(
  interests: string[],
  child: Pick<UniverseState["child"], "name" | "age">,
  told: number,
  recent: (string | null)[] = [],
) {
  const pool = interests.length
    ? interests
    : curiosityVectors("stories", child, Infinity).map((vector) => vector.theme);
  if (!pool.length) return null;
  const start = Math.max(0, told) % pool.length;
  const order = [...pool.slice(start), ...pool.slice(0, start)];
  const led = recent.slice(0, RECENT_EVENINGS);
  return (
    order.find((interest) => !led.includes(interest)) ??
    order.reduce((oldest, interest) =>
      led.indexOf(interest) > led.indexOf(oldest) ? interest : oldest,
    )
  );
}

export const DIRECT_REQUEST_TURNS = 3;

export type SelectedStoryFacts = {
  guards: string[];
  optional: string[];
};

// Confirmed real-life facts without name and age (already carried in identity),
// ready for per-story selection against tonight's accepted spark.
export function storyFactCandidates(world: UniverseState) {
  return memoryTags(world, "fact").map((tag) => tag.text);
}

// The author is given the child's identity, facts selected for tonight's spark (guards and
// optional strokes) and tonight's talk with the words that led into the tale. Interests belong
// to the voice; earlier tales and removed tags are not shown.
export function storyWritingContext(
  world: UniverseState,
  brief: StoryBrief | null = null,
  selected: SelectedStoryFacts | null = null,
) {
  const { identity } = childRealityContext(world);
  return {
    reality: selected
      ? { identity, guards: selected.guards, optional: selected.optional }
      : { identity },
    currentStory: brief
      ? {
          request: brief.request,
          // Already spoken while the tale was written; the author does not repeat it.
          spokenBridge: [brief.handoff, ...brief.waiting].filter(Boolean),
          // The scene played out aloud and the road spoken after it; requests stored
          // before the shared opening carry only the accepted offer.
          ...(brief.prologue.length
            ? { prologue: brief.prologue }
            : { acceptedOffer: brief.acceptedOffer }),
          ...(brief.answeredLine ? { answeredLine: brief.answeredLine } : {}),
          // The accepted invitation already names tonight's spark; the rest of the talk
          // stays out, so its passing details do not become a list to work through. A
          // tale the child asked for himself has no invitation: his last words carry it.
          ...(brief.prologue.length || brief.acceptedOffer.trim()
            ? {}
            : { callerTurns: brief.callerTurns.slice(-DIRECT_REQUEST_TURNS) }),
        }
      : null,
  };
}

// Notes carry relative words ("tomorrow", "at the weekend"): the writer is told today's
// date and how long ago each note was made, so a past event is never told as still ahead.
export function datedStoryNotes<P extends { date: string | null }, V extends { date: string }>(
  parentNotes: P[],
  voiceNotes: V[],
  now: number,
) {
  const days = (date: string | null) => {
    const then = date ? Date.parse(date) : NaN;
    return Number.isFinite(then) ? Math.max(0, Math.round((now - then) / 86_400_000)) : null;
  };
  return {
    today: new Date(now).toISOString().slice(0, 10),
    parentNotes: parentNotes.map((note) => ({ ...note, daysAgo: days(note.date) })),
    voiceNotes: voiceNotes.map((note) => ({ ...note, daysAgo: days(note.date) })),
  };
}

export function mergeStory(
  s: UniverseState,
  g: GeneratedStory,
): { next: UniverseState; storyId: string } {
  const id = uid();
  const now = new Date().toISOString();
  const story: Story = {
    id,
    title: g.title,
    summary: g.summary,
    ...(g.conflictType ? { conflictType: g.conflictType } : {}),
    genre: g.genre,
    mood: g.mood ?? "wonder",
    createdAt: now,
    scenes: g.scenes.map((sc) => ({ ...sc, art: g.art ?? "castle" })),
  };
  return {
    storyId: id,
    next: {
      ...s,
      stories: [story, ...s.stories],
      lastGeneratedAt: now,
      job: { id: uid(), status: "done", startedAt: now },
    },
  };
}

// Only the new story is sent to the save routine, so a save stays the same size however
// many stories the account holds. Its retired entity keys go empty: no fictional-world records.
export function storagePayload(world: UniverseState, storyId: string) {
  const story = world.stories.find((item) => item.id === storyId);
  if (!story) throw new Error("Story to save is missing");
  return { stories: [{ ...story, characterIds: [], locationId: "", artifactIds: [] }] };
}
