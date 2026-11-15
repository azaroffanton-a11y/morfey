import { generateStory, type GeneratedStory } from "./story.functions";
import { getState, setState } from "./store";
import { canCreateStory } from "./cooldown";
import type { Character, Story, UniverseState } from "./types";

const uid = () => Math.random().toString(36).slice(2, 10);

export function buildWorldContext(s: UniverseState) {
  const order = s.stories.map((x) => x.id); // newest first
  const ago = (id: string) => Math.max(0, order.indexOf(id));
  return {
    stories: s.stories.map((x) => ({ id: x.id, title: x.title, genre: x.genre, summary: x.summary, date: x.createdAt.slice(0, 10) })),
    characters: s.characters.map((c) => ({ id: c.id, name: c.name, kind: c.kind, speechStyle: c.speechStyle, lastSeenStoriesAgo: ago(c.lastStoryId) })),
    locations: s.locations.map((l) => ({ id: l.id, name: l.name, description: l.description, lastVisitedStoriesAgo: Math.min(...l.storyIds.map(ago), 99) })),
    artifacts: s.artifacts.map((a) => ({ id: a.id, name: a.name, description: a.description, timesUsed: a.usedInStoryIds.length })),
    openThreads: s.memory.map((m) => m.note),
  };
}

export function mergeStory(s: UniverseState, g: GeneratedStory): { next: UniverseState; storyId: string } {
  const id = uid();
  const now = new Date().toISOString();
  const art = g.art ?? "castle";
  const knownIds = new Set(s.characters.map((c) => c.id));
  const returning = (g.returningCharacterIds ?? []).filter((x) => knownIds.has(x));
  const newChars: Character[] = (g.newCharacters ?? []).slice(0, 2).map((c) => ({
    id: uid(), ...c, sprite: undefined,
    voice: { pitch: 0.8 + Math.random() * 0.8, rate: 0.85 + Math.random() * 0.3 },
    firstStoryId: id, lastStoryId: id, appearances: 1,
  }));
  const characters = s.characters.map((c) => (returning.includes(c.id) ? { ...c, lastStoryId: id, appearances: c.appearances + 1 } : c)).concat(newChars);

  let locationId = g.location?.existingId && s.locations.some((l) => l.id === g.location.existingId) ? g.location.existingId : "";
  let locations = s.locations;
  if (locationId) {
    locations = locations.map((l) => (l.id === locationId ? { ...l, storyIds: [...l.storyIds, id] } : l));
  } else {
    locationId = uid();
    const prev = s.stories[0]?.locationId;
    locations = [...locations.map((l) => (l.id === prev ? { ...l, links: [...l.links, locationId] } : l)),
      { id: locationId, name: g.location?.name ?? "Неизвестная земля", description: g.location?.description ?? "", art, storyIds: [id], links: prev ? [prev] : [] }];
  }

  const used = (g.usedArtifactIds ?? []).filter((x) => s.artifacts.some((a) => a.id === x));
  let artifacts = s.artifacts.map((a) => (used.includes(a.id) ? { ...a, usedInStoryIds: [...a.usedInStoryIds, id] } : a));
  const artifactIds = [...used];
  if (g.newArtifact) {
    const aid = uid();
    artifacts = [...artifacts, { id: aid, ...g.newArtifact, foundInStoryId: id, usedInStoryIds: [] }];
    artifactIds.push(aid);
  }

  const story: Story = {
    id, title: g.title, summary: g.summary, genre: g.genre, mood: g.mood ?? "wonder", createdAt: now,
    scenes: g.scenes.map((sc) => ({ ...sc, art })),
    characterIds: [...returning, ...newChars.map((c) => c.id)], locationId, artifactIds,
  };
  return {
    storyId: id,
    next: {
      ...s, characters, locations, artifacts,
      stories: [story, ...s.stories],
      memory: g.openThread ? [...s.memory.slice(-11), { storyId: id, note: g.openThread }] : s.memory,
      lastGeneratedAt: now,
      job: { id: uid(), status: "done", startedAt: now },
    },
  };
}

export async function createStory(): Promise<string> {
  const s = getState();
  if (!canCreateStory(s.lastGeneratedAt)) throw new Error("Следующая сказка будет доступна позже");
  setState((x) => ({ ...x, job: { id: uid(), status: "running", startedAt: new Date().toISOString() } }));
  try {
    const { name, age, character, hobbies, favorites } = s.child;
    const g = await generateStory({ data: { child: { name, age, character, hobbies, favorites }, world: buildWorldContext(s) } });
    const { next, storyId } = mergeStory(getState(), g);
    setState(() => next);
    return storyId;
  } catch (e) {
    setState((x) => ({ ...x, job: { id: uid(), status: "error", startedAt: new Date().toISOString(), error: String(e) } }));
    throw e;
  }
}
