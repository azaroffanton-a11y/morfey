import type { DialogueLine } from "./sphere-story";
import { countWords } from "./storycraft";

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
  return `Направление первого вопроса в этом разговоре: ${selected.focus}. Это направление, не готовая реплика: придумай новую формулировку с учётом известных интересов и возраста. recentDialogue — только история реплик для разнообразия: не повторяй недавние вопросы и темы, не принимай слова Сферы за факты ребёнка. Уже известные сведения не запрашивай заново; спроси об их новом развитии или о другом. Ответ ребёнка важнее выбранного направления; не возвращай его к заранее выбранной теме.`;
}

export const SPHERE_OPENING =
  "Поздоровайся тепло по-русски. Задай один новый вопрос по направлению этого разговора; не повторяй недавние вопросы и не спрашивай уже известное. Затем слушай.";
export const HANDOFF_MIN_WORDS = 45;
export const HANDOFF_MAX_WORDS = 70;
export const HANDOFF_SAFETY_MS = 45_000;

const beginnings = [
  "Можно устроиться чуть уютнее и оставить все большие дела до утра, пусть они тоже немного отдохнут.",
  "Пусть подушка станет маленьким тихим берегом, где можно немного отдохнуть, никуда не торопясь и не спеша.",
  "Сейчас можно никуда не спешить, а просто найти самое уютное местечко, где тебе особенно хорошо отдыхать.",
  "Если хочется, укройся поуютнее: сегодня мы отправимся в сказку совсем неспешно, маленькими шагами навстречу тихому чуду.",
  "Можно положить ладошку рядом с щекой и дать плечам немного отдохнуть, оставив все заботы до утра.",
];
const images = [
  "Представь крошечную лодочку из листа: она покачивается на гладкой воде, а тихие круги расходятся всё дальше и дальше.",
  "Вообрази мягкое облако над далёкой долиной: оно медленно плывёт, и даже самый торопливый ветер рядом с ним становится спокойнее.",
  "Представь, как в воображаемом саду один за другим закрываются цветы, а последний лепесток ещё чуть-чуть ловит тёплый свет.",
  "Вообрази маленький бумажный фонарик: он чуть покачивается, освещая ровно столько пути, сколько нужно для одного неторопливого шага.",
  "Представь тихую пристань, где маленькие кораблики складывают паруса, и волны едва слышно касаются деревянных ступенек у самой воды.",
];
const endings = [
  "Можешь слушать с открытыми глазами или дать им отдохнуть. Дальше — наша сказка.",
  "У каждого приключения есть тихое начало. Побудем в этой тишине, и пусть сказка раскроется сама.",
  "Ничего не нужно делать правильно или торопить. Оставим немного места для удивления — и для сказки.",
  "Можно просто слушать и отдыхать. Пусть всё громкое останется далеко, а сказка будет совсем близко.",
  "Мы никуда не спешим. Сохрани это маленькое ощущение уюта и слушай, как начинается сказка.",
];

export function storyHandoff(candidate: string, history: RecentVoiceDialogue[], seed: string) {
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
  if (
    words >= HANDOFF_MIN_WORDS &&
    words <= HANDOFF_MAX_WORDS &&
    !technical.test(clean) &&
    !repeated
  )
    return clean;

  // No extra paid model request, no delay and no lost story over a bad preface.
  const select = (parts: string[], offset: number) => {
    const start = (seedNumber(seed) >>> (offset * 5)) % parts.length;
    const ordered = [...parts.slice(start), ...parts.slice(0, start)];
    return (
      ordered.find((part) => !previous.slice(-12).some((text) => text.includes(part))) ??
      ordered[0] ??
      ""
    );
  };
  return [select(beginnings, 0), select(images, 2), select(endings, 4)].join(" ");
}
