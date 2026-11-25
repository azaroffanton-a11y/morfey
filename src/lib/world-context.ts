import { childRealityContext, knowledgeContext, worldWithKnowledge } from "./knowledge";
import type { GeneratedStory } from "./story.functions";
import type { Character, Story, UniverseState } from "./types";
import type { StoryBrief } from "./story-brief";

const uid = () => Math.random().toString(36).slice(2, 10);

export function buildWorldContext(source: UniverseState) {
  const s = worldWithKnowledge(source);
  const order = s.stories.map((x) => x.id); // newest first
  const ago = (id: string) => Math.max(0, order.indexOf(id));
  return {
    currentKnowledge: knowledgeContext(s),
    stories: s.stories.map((x) => ({
      id: x.id,
      title: x.title,
      genre: x.genre,
      summary: x.summary,
      date: x.createdAt.slice(0, 10),
    })),
    characters: s.characters.map((c) => ({
      id: c.id,
      name: c.name,
      kind: c.kind,
      description: c.description,
      speechStyle: c.speechStyle,
      lastSeenStoriesAgo: ago(c.lastStoryId),
    })),
    locations: s.locations.map((l) => ({
      id: l.id,
      name: l.name,
      description: l.description,
      links: l.links,
      lastVisitedStoriesAgo: Math.min(...l.storyIds.map(ago), 99),
    })),
    artifacts: s.artifacts.map((a) => ({
      id: a.id,
      name: a.name,
      description: a.description,
      foundInStoryId: a.foundInStoryId,
      usedInStoryIds: a.usedInStoryIds,
      lastSeenStoriesAgo: Math.min(...[a.foundInStoryId, ...a.usedInStoryIds].map(ago)),
      timesUsed: a.usedInStoryIds.length,
    })),
    openThreads: s.memory.map((m) => m.note),
  };
}

export function storyWritingContext(source: UniverseState, brief: StoryBrief | null = null) {
  const world = worldWithKnowledge(source);
  const archive = buildWorldContext(world);
  const requested = (brief?.acceptedOffer || brief?.request || "").toLocaleLowerCase("ru");
  const explicit = (name: string) =>
    Boolean(name.trim()) && requested.includes(name.toLocaleLowerCase("ru"));
  const recent = world.stories.slice(0, 3);
  const current = recent[0];
  const recentCharacters = new Set(recent.flatMap((story) => story.characterIds));
  const recentLocations = new Set(recent.map((story) => story.locationId));
  const recentArtifacts = new Set(recent.flatMap((story) => story.artifactIds));
  return {
    reality: childRealityContext(world),
    currentStory: brief,
    variation: world.stories.slice(0, 6).map((story) => ({
      id: story.id,
      title: story.title,
      genre: story.genre,
      summary: story.summary,
      opening: story.scenes[0]?.text.slice(0, 350) ?? "",
      ending: story.scenes.at(-1)?.text.slice(-500) ?? "",
      characterIds: story.characterIds,
      locationId: story.locationId,
      artifactIds: story.artifactIds,
    })),
    optionalReturns: {
      characters: archive.characters.filter(
        (entry) => explicit(entry.name) || !recentCharacters.has(entry.id),
      ),
      locations: archive.locations.filter(
        (entry) => explicit(entry.name) || !recentLocations.has(entry.id),
      ),
      artifacts: archive.artifacts.filter(
        (entry) => explicit(entry.name) || !recentArtifacts.has(entry.id),
      ),
    },
    recentFocus: current
      ? {
          characterIds: current.characterIds,
          locationId: current.locationId,
          artifactIds: current.artifactIds,
        }
      : null,
    // Complete continuity archive, deliberately separated from the optional story palette.
    archive,
    memory: world.memory,
  };
}

export function mergeStory(
  s: UniverseState,
  g: GeneratedStory,
): { next: UniverseState; storyId: string } {
  const id = uid();
  const now = new Date().toISOString();
  const art = g.art ?? "castle";
  const knownIds = new Set(s.characters.map((c) => c.id));
  const returning = (g.returningCharacterIds ?? []).filter((x) => knownIds.has(x));
  const newChars: Character[] = (g.newCharacters ?? []).slice(0, 2).map((c) => ({
    id: uid(),
    ...c,
    voice: { pitch: 0.8 + Math.random() * 0.8, rate: 0.85 + Math.random() * 0.3 },
    firstStoryId: id,
    lastStoryId: id,
    appearances: 1,
  }));
  const characters = s.characters
    .map((c) =>
      returning.includes(c.id) ? { ...c, lastStoryId: id, appearances: c.appearances + 1 } : c,
    )
    .concat(newChars);

  let locationId =
    g.location?.existingId && s.locations.some((l) => l.id === g.location.existingId)
      ? g.location.existingId
      : "";
  let locations = s.locations;
  if (locationId) {
    locations = locations.map((l) =>
      l.id === locationId ? { ...l, storyIds: [...l.storyIds, id] } : l,
    );
  } else {
    locationId = uid();
    locations = [
      ...locations,
      {
        id: locationId,
        name: g.location?.name ?? "Неизвестная земля",
        description: g.location?.description ?? "",
        art,
        storyIds: [id],
        links: [],
      },
    ];
  }
  const links = (g.linkedLocationIds ?? []).filter(
    (other) => other !== locationId && s.locations.some((l) => l.id === other),
  );
  locations = locations.map((l) =>
    l.id === locationId
      ? { ...l, links: [...new Set([...l.links, ...links])] }
      : links.includes(l.id)
        ? { ...l, links: [...new Set([...l.links, locationId])] }
        : l,
  );

  const used = (g.usedArtifactIds ?? []).filter((x) => s.artifacts.some((a) => a.id === x));
  let artifacts = s.artifacts.map((a) =>
    used.includes(a.id) ? { ...a, usedInStoryIds: [...a.usedInStoryIds, id] } : a,
  );
  const artifactIds = [...used];
  if (g.newArtifact) {
    const aid = uid();
    artifacts = [
      ...artifacts,
      { id: aid, ...g.newArtifact, foundInStoryId: id, usedInStoryIds: [] },
    ];
    artifactIds.push(aid);
  }

  const story: Story = {
    id,
    title: g.title,
    summary: g.summary,
    genre: g.genre,
    mood: g.mood ?? "wonder",
    createdAt: now,
    scenes: g.scenes.map((sc) => ({ ...sc, art })),
    characterIds: [...returning, ...newChars.map((c) => c.id)],
    locationId,
    artifactIds,
  };
  return {
    storyId: id,
    next: {
      ...s,
      characters,
      locations,
      artifacts,
      stories: [story, ...s.stories],
      memory: [
        ...s.memory.filter((m) => !g.resolvedThreadStoryIds?.includes(m.storyId)),
        ...(g.openThread ? [{ storyId: id, note: g.openThread }] : []),
      ],
      lastGeneratedAt: now,
      job: { id: uid(), status: "done", startedAt: now },
    },
  };
}
