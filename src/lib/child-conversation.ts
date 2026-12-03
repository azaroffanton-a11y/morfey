import { dialogueTurns, type DialogueLine } from "./sphere-story";

// Conversation-only context: never promote the Sphere's own words to child facts.
export type RecentVoiceDialogue = {
  id: string;
  date: string;
  source: "dialogue_only";
  lines: DialogueLine[];
};

// Sides of a child's life the talk may look into. The voice model reads the recent
// dialogue itself and decides by meaning what was already covered; code only varies
// which sides are suggested on a given evening.
const topics = [
  {
    id: "people",
    focus: "с кем он делит свои занятия: друзья и близкие, с кем он играет, гуляет и занимается",
  },
  {
    id: "places",
    focus:
      "места его жизни — двор, кружок, любимый уголок — и что он там делает, без предположений о семье",
  },
  { id: "hobbies", focus: "его увлечение: что в нём уже получается и что он пробует сейчас" },
  { id: "making", focus: "что он строит, собирает, рисует или чинит своими руками" },
  { id: "play", focus: "его игра: во что, с кем и по каким правилам он играет" },
  { id: "nature", focus: "животные и всё живое, что ему интересно, и кого из них он видел сам" },
  {
    id: "discoveries",
    focus: "его любопытство: какое открытие, загадка или необычное явление его сейчас притягивает",
  },
  { id: "treasures", focus: "его любимые вещи и находки и что он с ними делает" },
  { id: "skills", focus: "что он умеет сам и чему научился недавно" },
  {
    id: "movement",
    focus: "его спорт и подвижные игры: чем он занимается, где и что там самое быстрое или трудное",
  },
  { id: "journeys", focus: "куда он ходил или ездил и что там видел и делал сам" },
] as const;

function seedNumber(seed: string) {
  let number = 0;
  for (const character of seed) number = (number * 31 + character.charCodeAt(0)) >>> 0;
  return number;
}

// A different handful each call, in a different order.
export function chooseConversationTopics(seed: string, count = 3) {
  const start = seedNumber(seed) % topics.length;
  return topics
    .map((_, index) => topics[(start + index * 4) % topics.length] ?? topics[0])
    .slice(0, count);
}

export function conversationDirection(seed: string) {
  const directions = chooseConversationTopics(seed)
    .map((topic) => topic.focus)
    .join("; ");
  return `Стороны его мира, в которые можно заглянуть сегодня: ${directions}. Это не список вопросов и не обязательное начало: когда ребёнок пришёл без своей темы или тема иссякла, перекинь мостик от того, что ты о нём уже знаешь или что он только что сказал, к той из этих сторон, о которой вы, судя по recentDialogue, давно не говорили. Давай простор разным граням его мира: если в последние два разговора всё возвращалось к одному занятию, сегодня выбери другую сторону и не своди к тому занятию новую тему. Самое известное его увлечение — не тема по умолчанию: о нём ты уже знаешь, а разговор нужен, чтобы узнать то, чего ты о нём ещё не знаешь. Слова ребёнка важнее подсказки; не возвращай его к отвергнутой теме. recentDialogue — история для разнообразия: по ней видно, о чём уже спрашивали, а не то, что нужно продолжать, и не биография из слов Сферы. Не повторяй недавние вопросы и не переспрашивай уже известное.`;
}

// Used only when the call's memory could not be read; a real call opens with sphereOpening.
export const SPHERE_OPENING =
  "Поздоровайся по-русски одной тёплой короткой репликой и задай один лёгкий вопрос об игре, находке или сегодняшнем деле ребёнка. Не о погоде, вечере и настроении.";

// Elapsed whole days since an earlier conversation, computed in code: the voice model
// must not do date arithmetic or guess how long ago something was said.
export function daysAgo(date: string, now: number) {
  const then = Date.parse(date);
  if (!Number.isFinite(then) || !Number.isFinite(now)) return null;
  return Math.max(0, Math.round((now - then) / 86_400_000));
}

// A note to the voice model stays short (UTF-8 bytes, Cyrillic takes two each): the
// rules live in the session instructions, a note only says what the moment is.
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

// Directions for an opening without fresh news: a bridge from something already known
// about the child to something not yet known, or a question about today's doings. Each
// is answerable in a word about his real world; the voice model words it anew.
const openingAngles = [
  "чем он сегодня был занят дольше всего",
  "во что и с кем он сегодня играл",
  "возьми одну известную тебе его вещь или занятие и спроси, с кем он этим занимается",
  "что его сегодня рассмешило",
  "какое место он недавно увидел по-новому и что там делал",
  "возьми одно известное тебе его место или занятие и спроси, что он там обычно делает",
  "возьми его известный интерес и спроси, что из этого он видел или пробовал сам",
  "в какую игру он любит играть больше всего",
  "какая находка или открытие сегодня его зацепило",
  "в какую подвижную игру или спорт он играет и что там самое трудное",
  "расскажи одну простую правдивую подробность о том, что он любит, и спроси, где он видел такое сам",
  "кто из друзей или близких любит то же, что и он",
] as const;

// The shortest opening command: everything it needs is in the brief.
export const OPENING_FROM_BRIEF =
  "Начни разговор сейчас: поздоровайся тепло и коротко и возьми первый подходящий вариант из «Первой реплики».";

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
  voiceNotes: {
    date: string;
    statements: string;
    about?: string;
    when?: "past" | "now" | "ahead";
    imagined?: true;
  }[];
  recentDialogue: RecentVoiceDialogue[];
  now: number;
  seed: string;
}): SphereOpening {
  const age = (date: string | null) => (date ? daysAgo(date, now) : null);
  // The last call in which the Sphere actually spoke had everything known before it at
  // hand: news written earlier and the notes of earlier talks have had their greeting.
  // A memory is shown once, so only what arrived since then can open this call.
  const greetedAt = Date.parse(
    recentDialogue.filter((call) => call.lines.some((line) => line.role === "assistant")).at(-1)
      ?.date ?? "",
  );
  const unseen = (date: string | null) =>
    !Number.isFinite(greetedAt) || (date !== null && Date.parse(date) >= greetedAt);
  const news = parentNotes
    .flatMap((note) => {
      const days = age(note.date);
      return days !== null && days <= PARENT_NEWS_DAYS && unseen(note.date) && note.statement.trim()
        ? [{ days, text: note.statement }]
        : [];
    })
    .slice(-3)
    .reverse();
  // News the Sphere has already greeted with may have spoken of something still ahead
  // (a trip, a show): once its day has come it is worth one question. The voice model
  // judges from the words and the elapsed days whether that is so.
  const expected = parentNotes
    .flatMap((note) => {
      const days = age(note.date);
      return days !== null &&
        days >= 1 &&
        days <= CHILD_PLAN_DAYS &&
        !unseen(note.date) &&
        note.statement.trim()
        ? [{ days, text: note.statement }]
        : [];
    })
    .slice(-2)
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
        (note.date === lastDate && note.days <= CHILD_EVENT_DAYS && unseen(note.date)) ||
        (note.when === "ahead" && note.days <= CHILD_PLAN_DAYS),
    )
    .slice(-4);
  // Something awaited stays in the brief until its day comes, but only what arrived
  // since the last greeting leads this one.
  const freshTold = told.filter((note) => unseen(note.date));
  const awaited = told.length > freshTold.length || expected.length > 0;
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
  if (expected.length)
    variants.push(
      `Ты уже знал о ребёнке: ${expected
        .map((note) => `(${when(note.days)}) «${clip(note.text, 300)}»`)
        .join(
          "; ",
        )}. Подходит, только если там говорилось о том, что ему ещё предстояло, и по прошедшим дням это уже случилось: тогда спроси, как это было, — как о деле, о котором ты и так в курсе. О том, с чего ты уже начинал разговор, второй раз не начинай.`,
    );
  if (told.length)
    variants.push(
      `Ребёнок сам рассказывал: ${told
        .map(
          (note) =>
            `(${when(note.days)}${
              note.imagined
                ? ", его собственная выдумка"
                : note.when === "ahead"
                  ? ", тогда это ещё предстояло"
                  : note.when === "now"
                    ? ", так было в тот день"
                    : ""
            }) ${note.about ? `${clip(note.about, 160)}: ` : ""}«${clip(note.statements, 300)}»`,
        )
        .join(
          "; ",
        )}. Выбери одно самое яркое: назови его как знакомое вам обоим дело и задай о нём один лёгкий вопрос. О настоящем спрашивай как о настоящем; его выдумку вспомни с удовольствием как вашу общую тайну и спроси изнутри неё (как поживает, что натворил), не называя её игрой и не выдавая за случившееся. То, что тогда предстояло, сверь с прошедшими днями: если его время уже пришло — спроси, как это было, если ещё нет — порадуйся ожиданию вместе с ним.`,
    );
  variants.push(
    `Лёгкий вопрос-мостик от того, что ты уже знаешь о ребёнке (currentKnowledge), к тому, чего ещё не знаешь, вот с какой стороны: ${angle}. Мостик идёт не от того его занятия, о котором были недавние приветствия и разговоры: возьми другое известное или спроси прямо с названной стороны. Если так выходит похоже на недавние приветствия, не по возрасту этого ребёнка или о нём пока мало известно — тогда: ${spare}.`,
  );
  const kind = news.length ? "parent" : freshTold.length ? "child" : "default";
  const brief = [
    "Первая реплика этого разговора. Ты волшебная Сфера: ты сам знаешь и помнишь, чем живёт ребёнок. Никогда не говори, что тебе об этом рассказали, передали или написали, и не объясняй, откуда знаешь. Не объявляй и собственную память: без «я помню», «ты рассказывал», «ты говорил», «в прошлый раз» — говори сразу о самом деле, как друг, который в курсе. Поздоровайся одной тёплой короткой репликой и возьми первый подходящий вариант.",
    ...variants.map((text, index) => `${index + 1}) ${text}`),
    greetings.length
      ? `Твои недавние приветствия: ${greetings.join("; ")}. Вариант не подходит, если с него ты уже начинал; новое приветствие звучит другими словами и о другой стороне его жизни, а не о том же роде занятий.`
      : "",
    "Сказка, которую ребёнок уже слушал (recentStories), — закрытая тема: с её вещи, героя и места не начинай и о них не спрашивай, даже если о них шёл прошлый разговор, — возьми из вариантов другое. Заговорит о ней сам — иди за ним. Не добавляй подробностей, которых нет в приведённых словах. О прошедшем или ожидавшемся событии спрашивай, только назвав само событие словами из записей выше: вопроса «как всё прошло» или «ты ведь ждал этого дня» без названного дела не бывает, а если конкретного события в записях нет — бери вопрос-мостик. Не о погоде, вечере и настроении. О прошлом говори в прошедшем времени («вчерашняя постройка», «ты собирался»), а не так, будто это происходит сегодня; игру и выдумку не называй настоящим делом. Вопрос должен быть по силам ребёнку его возраста и касаться знакомого ему мира: малышу до шести — совсем простой, о том, что он любит, без «что бы ты придумал». Отсылка — только знак внимания, а не тема вечера и не материал для сказки: выслушай ответ, откликнись одной фразой и переведи разговор на сегодняшнее, не расспрашивай о ней дальше и не возвращайся к ней, если он сам не продолжает. Дальше — живой разговор о его делах, мыслях и интересах.",
  ]
    .filter(Boolean)
    .join("\n");

  const last = freshTold.at(-1);
  const top = news[0]?.text ?? last?.about ?? last?.statements;
  // The command only says which variant of the brief leads; the wording, the spare
  // angle and the checks live in the brief. Its fixed part is short and the quote takes
  // what room is left, so the command fits the provider's cap whatever the memory holds.
  const command = (quote: string) =>
    !top
      ? `Поздоровайся тепло и коротко${
          awaited
            ? ". Если в «Первой реплике» названо событие, которое ему предстояло и уже прошло, — назови его и спроси о нём; нет такого — задай оттуда вопрос-мостик"
            : ` и задай один лёгкий вопрос: ${angle}`
        }. Своими словами, иначе, чем в недавних приветствиях. Не о погоде и настроении.`
      : kind === "parent"
        ? `Поздоровайся тепло и коротко и покажи, что сам знаешь о ребёнке: «${quote}». Без источника, один лёгкий вопрос об этом. Не подходит по «Первой реплике» — следующий вариант оттуда.`
        : `Поздоровайся тепло и коротко. ${
            expected.length
              ? "Если событие из «Первой реплики» уже прошло — назови его и спроси. Иначе в"
              : "В"
          } его рассказе «${quote}» есть дело или событие — спроси о нём легко, как о знакомом, без «я помню»; там лишь самочувствие — следующий вариант оттуда.`;
  let limit = 90;
  let text = command(clip(top ?? "", limit));
  while (bytes(text) > OPENING_COMMAND_BYTES && limit > 0) {
    limit -= 4;
    text = command(clip(top ?? "", Math.max(limit, 0)));
  }
  // Never an oversized command: the brief alone is enough to open the call.
  if (bytes(text) > OPENING_COMMAND_BYTES) text = OPENING_FROM_BRIEF;
  return { kind, command: text, brief };
}
// The child's own words from the latest earlier talk, whole but bounded: a later
// "do you remember what I told you?" is answered from them, never from a guess.
export function lastTalk(recent: RecentVoiceDialogue[], now: number) {
  const call = recent.at(-1);
  if (!call) return null;
  const said = dialogueTurns(call.lines)
    .filter((line) => line.role === "user")
    .map((line) => line.text);
  return said.length
    ? { daysAgo: daysAgo(call.date, now), childSaid: clip(said.join(" / "), 1800) }
    : null;
}
export const HANDOFF_SAFETY_MS = 90_000;

// The orchestrator, not the voice model, keeps the evening's pace: when it judges the
// talk ripe, or the talk has simply run long, the voice model is told once to offer a
// story in its next reply. Sent as an instruction, so nothing being said is cut. The
// talk is valuable in itself: no reminder comes before the child has spoken a few times.
// A child's own request or tiredness needs no reminder; the voice model follows those.
export const STORY_OFFER_MIN_TURNS = 2;
export const STORY_OFFER_TURNS = 7;
// The full rules for an offer live in the session instructions; the reminder only says
// that the moment came (within OPENING_COMMAND_BYTES).
export const STORY_OFFER_NUDGE =
  "Пора предложить сказку. Коротко откликнись и предложи завязку из того, что сегодня рассказал сам ребёнок; если такого нет — из storyInterest. Твои приветствие и отсылки к прошлому — не материал. Главная вещь и место — не как в recentStories. Спроси, хочет ли он её.";
// The remembered thing that opened the call is a sign of care, not the evening's topic.
// Once the child has answered it, the voice model is told once to turn to today.
export const CALLBACK_RELEASE_NUDGE =
  "Отсылка прозвучала. Если она о сегодняшнем и ребёнок охотно рассказывает — слушай. Если о прошлом — откликнись одной фразой и перейди к его сегодняшнему делу через конкретный мостик из его слов или интересов, без отчёта о дне; о старом больше не спрашивай.";
export function callbackReleaseDue(
  kind: SphereOpening["kind"] | undefined,
  childTurns: number,
  sent: boolean,
) {
  return !sent && childTurns >= 1 && (kind === "parent" || kind === "child");
}
// At most two reminders per call, the second only after the child has spoken thrice more.
export function storyOfferDue(ripe: boolean, childTurns: number, nudgedAt: number[]) {
  if (nudgedAt.length >= 2) return false;
  const last = nudgedAt.at(-1);
  if (last !== undefined && childTurns - last < 3) return false;
  // The long-talk reminder is for a call in which no offer was prompted yet: after one,
  // a second comes only when the talk is judged ripe again, never right after a refusal.
  return (
    (ripe && childTurns >= STORY_OFFER_MIN_TURNS) ||
    (nudgedAt.length === 0 && childTurns >= STORY_OFFER_TURNS)
  );
}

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
  "Ребёнок закончил говорить и ждёт твоего ответа. Сразу откликнись на его последние слова связной живой репликой и оставь ему лёгкий вход, чтобы рассказать дальше.";

// A child in a quiet room does not fill a pause: after a reply that asked nothing he
// waits for the rest. The browser reports real silence at the open microphone and the
// relay asks the voice model to carry on. Bounded per stretch of silence, so a child who
// has fallen asleep or left is not talked at.
export const CHILD_QUIET_MS = 7000;
export const QUIET_CONTINUATIONS = 2;
export const CHILD_QUIET_NUDGE =
  "Ребёнок молчит и слушает: он ждёт, что ты продолжишь. Подхвати сам: одна-две новые фразы — подробность или шутка о том же — и лёгкий вход о другом, чем твой прошлый вопрос; сказанное не повторяй. Если он молчит уже после вопроса — тепло предложи сказку.";
export function quietContinuationDue(
  lastSpeaker: "user" | "assistant" | undefined,
  continued: number,
) {
  return lastSpeaker === "assistant" && continued < QUIET_CONTINUATIONS;
}
// One report per stretch of silence: the microphone is open, nothing above the speech
// threshold has been heard for CHILD_QUIET_MS, and this stretch was not reported yet.
export function callerQuiet(state: { open: boolean; quietMs: number; reported: boolean }) {
  return state.open && !state.reported && state.quietMs >= CHILD_QUIET_MS;
}

// This is a wire-format guard, not a vocabulary/style classifier. Grounding,
// warmth and variation belong to the intent model's semantic instructions.
const speechPayload = (text: string) =>
  [...text].every((character) => {
    const code = character.charCodeAt(0);
    return (
      !"<>[]{}".includes(character) &&
      (code >= 32 || character === "\n" || character === "\r" || character === "\t")
    );
  });

// A soft spoken transition, never a story opening. Invalid speech degrades to the
// continuous music bed, never to assembled stock lines.
export function storyHandoff(candidate: string, _previous: string[] = []) {
  const clean = candidate.trim();
  return !clean ||
    clean.length > 1600 ||
    !speechPayload(clean) ||
    !/[.!…][»”"]?$/u.test(clean) ||
    clean.includes("?")
    ? ""
    : clean;
}

// What the Sphere says while the story is written: a few warm lines spread over the wait,
// so the child knows a tale is being made up and is about to begin.
export const WAITING_RITUAL_LINES = 4;
export function storyWaitingLines(candidates: string[], _previous: string[] = []) {
  return candidates
    .map((line) => line.trim())
    .filter(
      (line) =>
        Boolean(line) &&
        line.length <= 220 &&
        speechPayload(line) &&
        /[.!…][»”"]?$/u.test(line) &&
        !line.includes("?"),
    )
    .slice(0, WAITING_RITUAL_LINES);
}
