import type { DialogueLine } from "./sphere-story";
import { countWords } from "./storycraft";
import { cleanSpeechHesitations } from "./speech-cleanup";
import { handoffThemes as themeImages } from "./story-handoff-images";

// Conversation-only context: never promote the Sphere's own words to child facts.
export type RecentVoiceDialogue = {
  id: string;
  date: string;
  source: "dialogue_only";
  lines: DialogueLine[];
};

const topics = [
  {
    id: "impressions",
    focus: "одно запомнившееся впечатление или приятная неожиданность",
    pattern: /понрав|запомн|удив|выходн|сегодня|вчера/iu,
  },
  {
    id: "places",
    focus: "интересное место или желанное путешествие, без предположений о семье",
    pattern: /куда|гуля|поход|ходили|ездили|мест[оа]|путешеств/iu,
  },
  {
    id: "hobbies",
    focus: "увлечение: чему нравится учиться и что хочется попробовать",
    pattern: /увлеч|нравится.*(?:делать|заниматься|изучать)|трениров|хокке|рисова/iu,
  },
  {
    id: "stories",
    focus: "что привлекает в сказках: загадки, смешные приключения, открытия",
    pattern: /в сказк|сказках|загад|приключен|геро/iu,
  },
  {
    id: "making",
    focus: "изобретения, постройки и собственные идеи ребёнка",
    pattern: /изобрет|строи|постро|собира|смастер|придум/iu,
  },
  {
    id: "nature",
    focus: "любопытство к животным и природным явлениям",
    pattern: /животн|динозавр|птиц|кит|лес|растен|мурав/iu,
  },
  {
    id: "science",
    focus: "любопытство к космосу, роботам, машинам или механизмам",
    pattern: /космос|звезд|звёзд|робот|сейф|машин|механизм|планет/iu,
  },
  {
    id: "play",
    focus: "интересная игра или собственное правило для игры",
    pattern: /игр|игруш|мяч|гонк/iu,
  },
  {
    id: "dreams",
    focus: "небольшая мечта или открытие, которое хочется сделать",
    pattern: /мечт|хотел.*(?:увид|узна|научи)|открыт/iu,
  },
] as const;

function seedNumber(seed: string) {
  let number = 0;
  for (const character of seed) number = (number * 31 + character.charCodeAt(0)) >>> 0;
  return number;
}

export function chooseConversationTopic(history: RecentVoiceDialogue[], seed: string) {
  const questions = history.flatMap((call) =>
    call.lines.filter((line) => line.role === "assistant" && line.text.includes("?")),
  );
  const start = seedNumber(seed) % topics.length;
  const ranked = topics.map((topic, index) => ({
    topic,
    rank: questions.reduce(
      (score, question, i) =>
        score + (topic.pattern.test(question.text) ? (i >= questions.length - 2 ? 100 : 1) : 0),
      0,
    ),
    tie: (index - start + topics.length) % topics.length,
  }));
  ranked.sort((a, b) => a.rank - b.rank || a.tie - b.tie);
  const selected = ranked[0];
  if (!selected) throw new Error("Conversation topics unavailable");
  return selected.topic;
}

export function conversationDirection(history: RecentVoiceDialogue[], seed: string) {
  const selected = chooseConversationTopic(history, seed);
  return `Необязательная подсказка, если разговору нужно новое направление: ${selected.focus}. Не обязана становиться первым вопросом. Можно просто тепло поздороваться или откликнуться на настроение. Слова ребёнка важнее подсказки; не возвращай его к отвергнутой теме. recentDialogue — история для разнообразия, не биография из слов Сферы. Не повторяй недавние вопросы и уже известное, не требуй нового факта в каждом разговоре.`;
}

export const SPHERE_OPENING =
  "Поздоровайся тепло по-русски и оставь место для ответа. Можно задать один уместный новый вопрос, но это не обязательно; не повторяй известное. Если ребёнок сразу просит сказку, пропусти вопросы.";
export const HANDOFF_SAFETY_MS = 90_000;

export type HandoffContext = {
  interests?: string[];
  // Newest first; fiction is used only for variety, never personal evidence.
  recentStories?: string[];
  excludedDirections?: string[];
};

export function handoffDirection(
  direction: string,
  history: RecentVoiceDialogue[],
  seed: string,
  context: HandoffContext = {},
) {
  if (themeImages.some((theme) => theme.pattern.test(direction))) return direction;
  // An unknown explicit request must not be replaced with a profile interest.
  const concreteDirection = direction.replace(
    /(?:про|о|об)\s+(?:(?:тих\p{L}*|нов\p{L}*|необыч\p{L}*)\s+)*(?:приключен\p{L}*|сказк\p{L}*|истори\p{L}*|геро\p{L}*)/giu,
    "",
  );
  if (/(?:^|\s)(?:про|о|об)\s+\p{L}/iu.test(concreteDirection)) return direction;
  const previous = history.flatMap((call) =>
    call.lines.filter((line) => line.role === "assistant").map((line) => line.text),
  );
  const eligible = themeImages.filter(
    (theme) =>
      context.interests?.some((interest) => theme.pattern.test(interest)) &&
      !context.excludedDirections?.some((refusal) => theme.pattern.test(refusal)),
  );
  const start = seedNumber(seed) % Math.max(eligible.length, 1);
  const ranked = eligible.map((theme, index) => ({
    theme,
    score:
      (context.recentStories ?? []).reduce(
        (total, story, i) => total + (theme.pattern.test(story) ? (i === 0 ? 100 : 5) : 0),
        0,
      ) + previous.slice(-12).filter((text) => theme.pattern.test(text)).length,
    tie: (index - start + eligible.length) % eligible.length,
  }));
  ranked.sort((a, b) => a.score - b.score || a.tie - b.tie);
  const chosen = ranked[0]?.theme;
  return chosen
    ? (context.interests?.find((interest) => chosen.pattern.test(interest)) ?? direction)
    : direction;
}

// Aggregate provider deltas before following the current proposal across clarifications.
// Never search old calls, cross a refusal or turn a Sphere proposal into a child fact.
export function acceptedStoryOffer(lines: DialogueLine[]) {
  const turns: DialogueLine[] = [];
  for (const line of lines) {
    const last = turns.at(-1);
    if (last?.role === line.role) last.text += line.text;
    else turns.push({ ...line });
  }
  // Live may already have emitted a short acknowledgement after consent.
  while (turns.at(-1)?.role === "assistant") turns.pop();
  const latest = turns.at(-2);
  if (latest?.role !== "assistant") return "";
  const offer = latest.text.trim();
  if (themeImages.some((theme) => theme.pattern.test(offer))) return offer;
  if (!/(?:такую|такой|эт[оу]\p{L}*|он[аи]?|там)\s|такую сказку/iu.test(offer)) return offer;
  const branch = [offer];
  for (let i = turns.length - 3; i >= Math.max(0, turns.length - 16); i--) {
    const turn = turns[i];
    if (!turn) break;
    if (turn.role === "user") {
      if (
        !/^(?:\s|[.,!?])*(?:а\s+)?(?:и\s+)?(?:что|как|почему|куда|зачем|оживает|а дальше)/iu.test(
          turn.text,
        )
      )
        break;
    } else {
      branch.unshift(turn.text.trim());
      if (/сказк|истори|приключен/iu.test(turn.text)) return branch.join("\n").slice(-8000);
    }
  }
  return offer;
}

export function handoffOpeningImage(text: string, direction: string) {
  const theme = themeImages.find((entry) => entry.pattern.test(direction));
  const sentences = text.match(/[^.!?]+[.!?]/gu) ?? [];
  return (
    sentences.find((sentence) => theme?.pattern.test(sentence)) ??
    sentences[1] ??
    sentences[0] ??
    text
  ).trim();
}
// Invalid speech degrades to the continuous music bed, never assembled stock lines.
export function storyHandoff(
  candidate: string,
  history: RecentVoiceDialogue[],
  _seed: string,
  _direction = "",
  _context: HandoffContext = {},
) {
  const clean = cleanSpeechHesitations(candidate);
  if (!clean || clean.length > 1600 || !/[.!][»”"]?$/u.test(clean)) return "";
  const technical =
    /контекст|генерац|метадан|профил|баз[ауе] данных|сохран[её]нн.*детал|соберу.*сказк|загляну.*(?:детал|памят)|нейросет|сервер|синтез/iu;
  const intrusive =
    /(?:закрой|закрывай).*глаз|(?:дыши|дышать).*правиль|тво(?:я|й|и)\s+(?:собак|велосипед|пап|мам|дедуш|бабуш)|(?:должен|должна|обязательно)\s+(?:уснуть|заснуть|дышать)/iu;
  const normalize = (text: string) =>
    text
      .toLocaleLowerCase("ru")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  const previous = history.flatMap((call) =>
    call.lines.filter((line) => line.role === "assistant").map((line) => line.text),
  );
  const sentences = clean.match(/[^.!?]+[.!?]/gu) ?? [];
  const repeated =
    previous.some((text) => normalize(text).includes(normalize(clean))) ||
    sentences.some(
      (sentence) =>
        countWords(sentence) >= 12 &&
        previous.slice(-12).some((text) => normalize(text).includes(normalize(sentence))),
    );
  return technical.test(clean) || intrusive.test(clean) || clean.includes("?") || repeated
    ? ""
    : clean;
}
