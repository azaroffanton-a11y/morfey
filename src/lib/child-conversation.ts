import { dialogueTurns, type DialogueLine } from "./sphere-story";
import { countWords } from "./storycraft";
import { cleanSpeechHesitations } from "./speech-cleanup";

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
    pattern: /увлеч|нравится.*(?:делать|заниматься|изучать)|трениров|рисова/iu,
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
    pattern: /космос|звезд|звёзд|робот|машин|механизм|планет/iu,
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

function rankTopics(history: RecentVoiceDialogue[], seed: string) {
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
  return ranked.map(({ topic }) => topic);
}

// Sides of the child's life least covered by recent questions, freshest first.
export function chooseConversationTopics(history: RecentVoiceDialogue[], seed: string, count = 3) {
  return rankTopics(history, seed).slice(0, count);
}

export function chooseConversationTopic(history: RecentVoiceDialogue[], seed: string) {
  const selected = rankTopics(history, seed)[0];
  if (!selected) throw new Error("Conversation topics unavailable");
  return selected;
}

export function conversationDirection(history: RecentVoiceDialogue[], seed: string) {
  const directions = chooseConversationTopics(history, seed)
    .map((topic) => topic.focus)
    .join("; ");
  return `Подсказка направлений — стороны жизни ребёнка, о которых вы давно не говорили: ${directions}. Это не список вопросов и не обязательное начало: когда ребёнок пришёл без своей темы или вопрос оказался трудным, загляни в одну из них лёгким вопросом о его сегодняшнем дне, на который просто ответить, без обязательного собственного ответа. Слова ребёнка важнее подсказки; не возвращай его к отвергнутой теме. recentDialogue — история для разнообразия: по ней видно, о чём уже спрашивали, а не то, что нужно продолжать, и не биография из слов Сферы. Не повторяй недавние вопросы и не переспрашивай уже известное; новое о ребёнке приходит из его собственных рассказов, а не из расспросов.`;
}

// Used only when the call's memory could not be read; a real call opens with sphereOpening.
export const SPHERE_OPENING =
  "Поздоровайся по-русски одной тёплой короткой репликой и задай один лёгкий вопрос о находке, постройке или открытии ребёнка. Не о погоде, вечере и настроении.";

// Elapsed whole days since an earlier conversation, computed in code: the voice model
// must not do date arithmetic or guess how long ago something was said.
export function daysAgo(date: string, now: number) {
  const then = Date.parse(date);
  if (!Number.isFinite(then) || !Number.isFinite(now)) return null;
  return Math.max(0, Math.round((now - then) / 86_400_000));
}

// The provider rejects longer opening commands (UTF-8 bytes, Cyrillic takes two each).
export const OPENING_COMMAND_BYTES = 480;
const PARENT_NEWS_DAYS = 2;
const CHILD_EVENT_DAYS = 3;
const CHILD_PLAN_DAYS = 10;
const bytes = (text: string) => new TextEncoder().encode(text).length;
const oneLine = (text: string) => text.replace(/\s+/gu, " ").trim();
const clip = (text: string, limit: number) => {
  const characters = [...oneLine(text)];
  return characters.length > limit
    ? `${characters.slice(0, limit).join("").trimEnd()}…`
    : characters.join("");
};
const when = (days: number) =>
  days === 0 ? "сегодня" : days === 1 ? "вчера" : `дней назад: ${days}`;

// Directions for an opening without fresh news: each learns something real about the
// child or widens what he knows. The voice model words the question itself, every time anew.
const openingAngles = [
  "что необычного он недавно заметил или нашёл",
  "что он недавно строил, собирал, рисовал или чинил",
  "какую машину или прибор он бы придумал и что она умела бы",
  "что его недавно рассмешило",
  "что у него недавно получилось впервые",
  "у какой вещи ему хочется посмотреть, что внутри и как она работает",
  "за каким животным ему интересно наблюдать",
  "в какую игру он недавно играл и какое в ней главное правило",
  "куда ему хочется попасть и что там рассмотреть поближе",
  "чему ему хочется научиться",
  "расскажи одну простую подробность о том, как что-то устроено, и спроси его догадку",
  "что он недавно узнал такого, чего раньше не знал",
] as const;

export type SphereOpening = {
  kind: "parent" | "child" | "default";
  // Sent as the greeting command; always within OPENING_COMMAND_BYTES.
  command: string;
  // Appended to the session instructions; the command refers to it by name.
  brief: string;
};

// The server, not the voice model, decides what the first words are about: the freshest
// thing the Sphere knows, else a different angle each call. The model only judges meaning
// (is this news about the child, was it already greeted with) from the text given here.
export function sphereOpening({
  parentNotes,
  voiceNotes,
  recentDialogue,
  now,
  seed,
}: {
  parentNotes: { date: string | null; statement: string }[];
  voiceNotes: { date: string; statements: string; when?: "past" | "now" | "ahead" }[];
  recentDialogue: RecentVoiceDialogue[];
  now: number;
  seed: string;
}): SphereOpening {
  const age = (date: string | null) => (date ? daysAgo(date, now) : null);
  const news = parentNotes
    .flatMap((note) => {
      const days = age(note.date);
      return days !== null && days <= PARENT_NEWS_DAYS && note.statement.trim()
        ? [{ days, text: note.statement }]
        : [];
    })
    .slice(-3)
    .reverse();
  const heard = voiceNotes.flatMap((note) => {
    const days = age(note.date);
    return days !== null && note.statements.trim() ? [{ ...note, days }] : [];
  });
  const lastDate = heard.at(-1)?.date;
  // The last talk's notes while they are fresh, and anything he was looking forward to
  // for longer: an awaited trip is worth asking about once its day has come.
  const told = heard
    .filter(
      (note) =>
        (note.date === lastDate && note.days <= CHILD_EVENT_DAYS) ||
        (note.when === "ahead" && note.days <= CHILD_PLAN_DAYS),
    )
    .slice(-4);
  const greetings = recentDialogue.slice(-4).flatMap((call) => {
    const first = dialogueTurns(call.lines).find((line) => line.role === "assistant");
    const days = age(call.date);
    return first && days !== null ? [`(${when(days)}) «${clip(first.text, 200)}»`] : [];
  });
  const start = seedNumber(seed) % openingAngles.length;
  const angle = openingAngles[start] ?? openingAngles[0];
  const spare = openingAngles[(start + 5) % openingAngles.length] ?? openingAngles[0];

  const variants: string[] = [];
  if (news.length)
    variants.push(
      `Свежее о ребёнке, от новых к старым: ${news
        .map((note) => `(${when(note.days)}) «${clip(note.text, 400)}»`)
        .join(
          "; ",
        )}. Возьми самую свежую запись, которая по смыслу — новость о самом ребёнке: его самочувствие, событие с ним или то, чего он ждёт. Скажи о ней как о том, что знаешь сам, порадуйся или посочувствуй и задай один лёгкий вопрос о ней. Поручения о сказках, памяти и разговоре новостью не считаются.`,
    );
  if (told.length)
    variants.push(
      `Ребёнок сам рассказывал: ${told
        .map(
          (note) =>
            `(${when(note.days)}${
              note.when === "ahead"
                ? ", тогда это ещё предстояло"
                : note.when === "now"
                  ? ", так было в тот день"
                  : ""
            }) «${clip(note.statements, 300)}»`,
        )
        .join(
          "; ",
        )}. Выбери одно самое яркое настоящее и покажи, что помнишь его: назови и задай один лёгкий вопрос. То, что тогда предстояло, сверь с прошедшими днями: если его время уже пришло — спроси, как это было, если ещё нет — порадуйся ожиданию вместе с ним.`,
    );
  variants.push(
    `Новый лёгкий вопрос: ${angle}. Если он похож на недавние приветствия — тогда: ${spare}.`,
  );
  const kind = news.length ? "parent" : told.length ? "child" : "default";
  const brief = [
    "Первая реплика этого разговора. Ты волшебная Сфера: ты сам знаешь и помнишь, чем живёт ребёнок. Никогда не говори, что тебе об этом рассказали, передали или написали, и не объясняй, откуда знаешь. Поздоровайся одной тёплой короткой репликой и возьми первый подходящий вариант.",
    ...variants.map((text, index) => `${index + 1}) ${text}`),
    greetings.length
      ? `Твои недавние приветствия: ${greetings.join("; ")}. Вариант не подходит, если с него ты уже начинал; новое приветствие звучит другими словами и о другом.`
      : "",
    "Не добавляй подробностей, которых нет в приведённых словах. Не о погоде, вечере и настроении. Отсылка — только знак, что ты помнишь и бережёшь ребёнка: выслушай ответ, откликнись одной фразой и отпусти эту тему, не расспрашивай о ней дальше и не возвращайся к ней, если он сам не продолжает. Дальше — живой разговор о его делах, мыслях и интересах.",
  ]
    .filter(Boolean)
    .join("\n");

  const top = news[0]?.text ?? told.at(-1)?.statements;
  const command = top
    ? (quote: string) =>
        `Поздоровайся тёплой короткой репликой и покажи, что ${
          kind === "parent" ? "сам знаешь о ребёнке" : "помнишь его рассказ"
        }: «${quote}». Без источника, один лёгкий вопрос об этом. Не подходит по «Первой реплике» — следующий вариант оттуда.`
    : () =>
        `Поздоровайся тёплой короткой репликой с одним лёгким вопросом: ${angle}. Своими словами, иначе, чем в недавних приветствиях. Не о погоде и настроении.`;
  let limit = 90;
  let text = command(clip(top ?? "", limit));
  while (bytes(text) > OPENING_COMMAND_BYTES && limit > 8) {
    limit -= 8;
    text = command(clip(top ?? "", limit));
  }
  return { kind, command: text, brief };
}
export const HANDOFF_SAFETY_MS = 90_000;

// Caller transcripts arrive late and interleaved with the reply they caused. Words the
// child finished before the reply began belong to that reply; only speech after it opens
// a new turn, which drops reply text not yet voiced. Sounding speech is never cut.
export function interruptsReply(
  caller: { start_ms?: number | null; end_ms?: number | null },
  replyStartMs: number | undefined,
) {
  const end = caller.end_ms || caller.start_ms;
  if (replyStartMs === undefined || !end || !Number.isFinite(end) || !(replyStartMs > 0))
    return true;
  return end > replyStartMs;
}
// A child's finished short answer must never be met with mutual silence.
export const UNANSWERED_TURN_MS = 4500;
export const UNANSWERED_TURN_NUDGE =
  "Ребёнок закончил говорить и ждёт твоего ответа. Сразу откликнись на его последние слова связной репликой; если ждёшь ответа, дай понятный лёгкий вопрос или приглашение.";

const technical =
  /контекст|генерац|метадан|профил|баз[ауе] данных|сохран[её]нн.*детал|загляну.*(?:детал|памят)|нейросет|сервер|синтез|загруз|секунд|минут/iu;
const intrusive =
  /(?:закрой|закрывай).*глаз|(?:дыши|дышать).*правиль|тво(?:я|й|и|ю|его|ей)\s+(?:собак|велосипед|пап|мам|дедуш|бабуш|брат|сестр)|(?:должен|должна|обязательно)\s+(?:уснуть|заснуть|дышать)/iu;
const normalize = (text: string) =>
  text
    .toLocaleLowerCase("ru")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

// A soft spoken transition, never a story opening. Invalid speech degrades to the
// continuous music bed, never to assembled stock lines.
export function storyHandoff(candidate: string, previous: string[] = []) {
  const clean = cleanSpeechHesitations(candidate);
  if (!clean || clean.length > 1600 || !/[.!][»”"]?$/u.test(clean)) return "";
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

// Short reminders spoken one at a time while the story is being written.
export function storyWaitingLines(candidates: string[], previous: string[] = []) {
  const seen = new Set<string>();
  const earlier = previous.map(normalize);
  return candidates
    .map((line) => cleanSpeechHesitations(line))
    .filter((line) => {
      const key = normalize(line);
      const words = countWords(line);
      if (
        words < 3 ||
        line.length > 220 ||
        !/[.!…][»”"]?$/u.test(line) ||
        line.includes("?") ||
        technical.test(line) ||
        intrusive.test(line) ||
        seen.has(key) ||
        earlier.some((text) => text.includes(key))
      )
        return false;
      seen.add(key);
      return true;
    })
    .slice(0, 8);
}
