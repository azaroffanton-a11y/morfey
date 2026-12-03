import { childRealityContext } from "./knowledge";
import type { GeneratedStory } from "./story-generation";
import type { Story, UniverseState } from "./types";
import type { StoryBrief } from "./story-brief";

const uid = () => Math.random().toString(36).slice(2, 10);

// Everything the writer receives: real-life constraints, tonight's choice and a
// short list of told stories used only to avoid repetition.
// Story themes grow from accumulated interests, one in turn per story, so neither the
// latest conversation nor a single favourite decides every evening.
export function interestInTurn(interests: string[], told: number) {
  return interests.length ? (interests[told % interests.length] ?? null) : null;
}

// The form of tonight's story, in turn: the author follows it instead of one habitual
// find-a-thing-and-follow-the-trail skeleton. The child's own request may call for another.
export const STORY_SHAPES = [
  "Состязание: игра, матч или гонка с необычным соперником. Понятные правила, первый раунд проигран смешно, герой придумывает приём, решающий розыгрыш — честная победа или ничья, после которой соперники становятся приятелями.",
  "Переполох: маленькое чудо выходит из-под контроля и смешно разрастается. Каждый удавшийся ход героя направляет его в новое место или меняет масштаб переполоха, пока герой не понимает правило и не останавливает его остроумным обратным ходом.",
  "Детектив: что-то случилось, и есть две-три версии. Честные улики показаны слушателю так, что он может догадаться сам; чудо помогает лишь увидеть или услышать улику, а вывод делает герой. Виноватый оказывается не злодеем.",
  "Стройка: герой строит или изобретает то, что очень нужно ему или новому знакомому. Каждая удачная часть сразу запускает следующее действие и открывает более серьёзное испытание, пока ранняя находка не помогает всей постройке выдержать решающую минуту.",
  "Проводы домой: герой встречает того, кто потерялся или отстал, и провожает его. Два-три разных препятствия по дороге, каждое берётся иначе; у цели — трудное тёплое прощание и маленький подарок на память.",
  "Обмен: герою нужна одна вещь или помощь, а у каждого встречного чудака — своё встречное желание. Цепочка уговоров и обменов запутывается, и герой находит ход, от которого довольны все сразу.",
  "Туда и обратно: герой попадает в необычное место, где действует один странный закон, противоположный привычному. Сначала закон мешает, потом герой понимает его и оборачивает себе на пользу, чтобы успеть вернуться.",
  "Секрет друга: у нового спутника есть беда или страх, о котором он не говорит и из-за которого чудит. Герой по мелочам догадывается, в чём дело, и помогает хитростью, не выдавая его перед другими.",
  "Поиск по следам: пропажа и настоящие следы, которые надо читать глазами и руками. Первая версия разумна, но неверна; находка лежит там, где никто не смотрел, а причина пропажи смешная и безобидная.",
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
    storyInterest: newInterests[0] ?? interestInTurn(reality.interests, world.stories.length),
    newInterests,
    storyShape: storyShapeInTurn(world.stories.length + [...world.child.name].length),
    companionInterest: newInterests.length ? interestInTurn(earlier, world.stories.length) : null,
    currentStory: brief
      ? {
          request: brief.request,
          acceptedOffer: brief.acceptedOffer,
          ...(brief.answeredLine ? { answeredLine: brief.answeredLine } : {}),
          callerTurns: brief.callerTurns,
        }
      : null,
    alreadyTold: world.stories
      .slice(0, 6)
      .map((story) => ({ title: story.title, summary: story.summary })),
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
