import type { DialogueLine } from "./sphere-story";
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
  return `Подсказка направлений — стороны жизни ребёнка, о которых вы давно не говорили: ${directions}. Это не список вопросов и не обязательное начало: когда ребёнок пришёл без своей темы или вопрос оказался трудным, загляни в одну из них лёгким вопросом о его сегодняшнем дне, на который просто ответить, и первым скажи своё. Слова ребёнка важнее подсказки; не возвращай его к отвергнутой теме. recentDialogue — история для разнообразия: по ней видно, о чём уже спрашивали, а не то, что нужно продолжать, и не биография из слов Сферы. Не повторяй недавние вопросы и не переспрашивай уже известное; новое о ребёнке приходит из его собственных рассказов, а не из расспросов.`;
}

export const SPHERE_OPENING =
  "Поздоровайся тепло по-русски одной короткой репликой с одним лёгким вопросом: если ребёнок недавно рассказал о своём состоянии или ожидании, спроси, как с этим теперь, иначе — простое о сегодняшнем вечере. Если он сразу просит сказку, пропусти вопросы.";

// Elapsed whole days since an earlier conversation, computed in code: the voice model
// must not do date arithmetic or guess how long ago something was said.
export function daysAgo(date: string, now: number) {
  const then = Date.parse(date);
  if (!Number.isFinite(then) || !Number.isFinite(now)) return null;
  return Math.max(0, Math.round((now - then) / 86_400_000));
}
export const HANDOFF_SAFETY_MS = 90_000;

// Caller transcripts arrive late and interleaved with the reply they caused. Words the
// child finished before the reply began must not cut that reply's beginning off; only
// speech after it is a real interruption. Unknown timing keeps the interruption.
export function interruptsReply(
  caller: { start_ms?: number | null; end_ms?: number | null },
  replyStartMs: number | undefined,
) {
  const end = caller.end_ms || caller.start_ms;
  if (replyStartMs === undefined || !end || !Number.isFinite(end) || !(replyStartMs > 0))
    return true;
  return end > replyStartMs;
}
// The talk before a story is short. Counted in code, because a voice model asked to
// "offer a story in time" kept asking questions for eleven minutes.
export const STORY_OFFER_AFTER_TURNS = 4;
export const STORY_OFFER_CUE =
  "Разговор уже достаточно длинный. Если ребёнок ещё не просил сказку, больше не расспрашивай: в следующей реплике коротко откликнись на его слова и пригласи в сказку по правилам приглашения, спросив, хочет ли он её послушать.";
const unsure = /^(?:\P{L})*(?:(?:ну|я|даже|пока)\s+)*не\s*знаю(?:\P{L})*$/iu;

// True once the Sphere should stop asking and invite the child into a story: the child
// has answered enough times, or twice could not answer. A story already on the table
// (offered or asked for) needs no cue.
export function storyOfferDue(lines: DialogueLine[]) {
  const turns: DialogueLine[] = [];
  for (const line of lines) {
    const last = turns.at(-1);
    if (last?.role === line.role) last.text += line.text;
    else turns.push({ ...line });
  }
  if (turns.some((turn) => /сказк/iu.test(turn.text))) return false;
  const answers = turns.filter((turn) => turn.role === "user" && /\p{L}/u.test(turn.text));
  return (
    answers.length >= STORY_OFFER_AFTER_TURNS ||
    answers.filter((turn) => unsure.test(turn.text)).length >= 2
  );
}

// A child's finished short answer must never be met with mutual silence.
export const UNANSWERED_TURN_MS = 4500;
export const UNANSWERED_TURN_NUDGE =
  "Ребёнок закончил говорить и ждёт твоего ответа. Сразу откликнись на его последние слова одной цельной репликой и закончи её вопросом или приглашением.";

// One owner for the step from conversation to story. Verified consent starts the
// story task by itself; a Live handoff is needed only for other backend work.
export function nextVoiceTask(state: {
  consented: boolean;
  storyRequested: boolean;
  storyFailed: boolean;
  delegations: number;
}): "story" | "delegation" | null {
  if (state.consented && !state.storyRequested && !state.storyFailed) return "story";
  return state.delegations > 0 ? "delegation" : null;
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
