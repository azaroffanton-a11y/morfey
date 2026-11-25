import type { DialogueLine } from "./sphere-story";
import { countWords } from "./storycraft";
import {
  handoffThemes as themeImages,
  unthemedHandoffImages as images,
} from "./story-handoff-images";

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
export const HANDOFF_MIN_WORDS = 45;
export const HANDOFF_MAX_WORDS = 60;
export const HANDOFF_SAFETY_MS = 45_000;

const beginnings = [
  "Можно устроиться чуть уютнее и оставить все большие дела до утра, пусть они тоже немного отдохнут.",
  "Можно устроиться поудобнее и оставить дневную суету позади, чтобы спокойно встретить начало нового необычного приключения.",
  "Сейчас можно никуда не спешить, а просто найти самое уютное местечко, где тебе особенно хорошо отдыхать.",
  "Если хочется, укройся поуютнее: сегодня мы отправимся в сказку совсем неспешно, маленькими шагами навстречу тихому чуду.",
  "Можно положить ладошку рядом с щекой и дать плечам немного отдохнуть, оставив все заботы до утра.",
];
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
const endings = [
  "Можешь слушать с открытыми глазами или дать им отдохнуть. Дальше — наша сказка.",
  "У каждого приключения есть тихое начало. Побудем в этой тишине, и пусть сказка раскроется сама.",
  "Ничего не нужно делать правильно или торопить. Оставим немного места для удивления — и для сказки.",
  "Можно просто слушать и отдыхать. Пусть всё громкое останется далеко, а сказка будет совсем близко.",
  "Мы никуда не спешим. Сохрани это маленькое ощущение уюта и слушай, как начинается сказка.",
];

export function storyHandoff(
  candidate: string,
  history: RecentVoiceDialogue[],
  seed: string,
  direction = "",
  context: HandoffContext = {},
) {
  direction = handoffDirection(direction, history, seed, context);
  const previous = history.flatMap((call) =>
    call.lines.filter((line) => line.role === "assistant").map((line) => line.text),
  );
  const clean = candidate.trim();
  const words = countWords(clean);
  const technical =
    /контекст|генерац|метадан|профил|баз[ауе] данных|сохран[её]нн.*детал|соберу.*сказк|загляну.*(?:детал|памят)|нейросет|сервер|синтез/iu;
  const normalize = (text: string) =>
    text
      .toLocaleLowerCase("ru")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  const sentences = clean.match(/[^.!?]+[.!?]/gu) ?? [];
  const repeated =
    previous.some((text) => normalize(text).includes(normalize(clean))) ||
    sentences.some(
      (sentence) =>
        countWords(sentence) >= 6 &&
        previous.slice(-12).some((text) => normalize(text).includes(normalize(sentence))),
    );
  const theme = themeImages.find((entry) => entry.pattern.test(direction));
  const intrusive =
    /(?:закрой|закрывай).*глаз|(?:дыши|дышать).*правиль|тво(?:я|й|и)\s+(?:собак|велосипед|пап|мам|дедуш|бабуш)|(?:должен|должна|обязательно)\s+(?:уснуть|заснуть|дышать)/iu;
  if (
    words >= HANDOFF_MIN_WORDS &&
    words <= HANDOFF_MAX_WORDS &&
    !technical.test(clean) &&
    !repeated &&
    !clean.includes("?") &&
    !intrusive.test(clean) &&
    (!theme || theme.pattern.test(clean))
  )
    return clean;

  // No extra paid model request, no delay and no lost story over a bad preface.
  const select = (parts: string[], offset: number) => {
    const start = seedNumber(`${seed}:${offset}`) % parts.length;
    const ordered = [...parts.slice(start), ...parts.slice(0, start)];
    return (
      ordered.find((part) => !previous.some((text) => normalize(text).includes(normalize(part)))) ??
      ordered[0] ??
      ""
    );
  };
  const opening = select(theme?.images ?? images, 2);
  // Keep every deterministic combination within the established spoken-time budget.
  for (const beginning of [select(beginnings, 0), ...beginnings]) {
    for (const ending of [select(endings, 4), ...endings]) {
      const result = [beginning, opening, ending].join(" ");
      const length = countWords(result);
      if (length >= HANDOFF_MIN_WORDS && length <= HANDOFF_MAX_WORDS) return result;
    }
  }
  throw new Error("Emergency opening exceeds the speech budget");
}
