import { childRealityContext } from "./knowledge";
import type { GeneratedStory } from "./story-generation";
import type { Story, UniverseState } from "./types";
import type { StoryBrief } from "./story-brief";
import { curiosityVectors } from "./child-conversation";

const uid = () => Math.random().toString(36).slice(2, 10);

// Everything the writer receives: real-life constraints, tonight's choice and a
// short list of told stories used only to avoid repetition.
// Story themes grow from accumulated interests, one in turn per story, so neither the
// latest conversation nor a single favourite decides every evening.
export function interestInTurn(interests: string[], told: number) {
  return interests.length ? (interests[told % interests.length] ?? null) : null;
}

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

// A possible kind of plot, in turn: a bare label for variety that the author is free to
// ignore. The count stays coprime with 4.
export const STORY_SHAPES = [
  "Состязание",
  "Проводы домой",
  "Успеть до срока",
  "Поиск по следам",
  "Стройка",
  "Доставка",
  "Загадка",
] as const;
export function storyShapeInTurn(told: number) {
  return STORY_SHAPES[(told * 4 + 1) % STORY_SHAPES.length] ?? STORY_SHAPES[0];
}

// An interest the child named in tonight's conversation goes first; an older one, in
// its turn, is offered beside it so the two may be combined.
export function storyWritingContext(
  world: UniverseState,
  brief: StoryBrief | null = null,
  tonight: string[] = [],
) {
  const reality = childRealityContext(world);
  const newInterests = tonight.filter((interest) => reality.interests.includes(interest));
  const earlier = reality.interests.filter((interest) => !newInterests.includes(interest));
  return {
    reality,
    // The vector the evening actually opened with, when its request recorded one.
    storyInterest:
      newInterests[0] ??
      brief?.evening?.interest ??
      storyInterestInTurn(reality.interests, world.child, world.stories.length),
    neighbouringInterests: curiosityVectors(`story-${world.stories.length}`, world.child).map((vector) => vector.theme),
    newInterests,
    storyShape: storyShapeInTurn(world.stories.length + [...world.child.name].length),
    companionInterest: newInterests.length ? interestInTurn(earlier, world.stories.length) : null,
    currentStory: brief
      ? {
          request: brief.request,
          // The spoken opening is canon even when the child chose their own theme
          // and no Sphere offer was accepted into the prologue.
          spokenBridge: [brief.handoff, ...brief.waiting].filter(Boolean),
          ...(brief.rule ? { rule: brief.rule } : {}),
          // The scene played out aloud and the road spoken after it; requests stored
          // before the shared opening carry only the accepted offer.
          ...(brief.prologue.length
            ? {
                prologue: brief.prologue,
                ...(brief.wonder ? { wonder: brief.wonder } : {}),
              }
            : { acceptedOffer: brief.acceptedOffer }),
          ...(brief.answeredLine ? { answeredLine: brief.answeredLine } : {}),
          callerTurns: brief.callerTurns,
        }
      : null,
    alreadyTold: world.stories
      .slice(0, 6)
      .map((story) => ({
        title: story.title,
        summary: story.summary,
        ...(story.conflictType ? { conflictType: story.conflictType } : {}),
      })),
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

// The account save routine still expects the retired entity keys; send them empty
// so stories are stored without any fictional-world records.
export function storagePayload(world: UniverseState) {
  return {
    ...world,
    stories: world.stories.map((story) => ({
      ...story,
      characterIds: [],
      locationId: "",
      artifactIds: [],
    })),
    characters: [],
    locations: [],
    artifacts: [],
    memory: [],
  };
}
