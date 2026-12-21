import { dialogueTurns, WAITING_LINE_CHARS, type DialogueLine } from "./sphere-story";
import { calendarDaysAgo, eventCalendar, eventWasCovered, EVENT_MEMORY_DAYS } from "./conversation-calendar";

// Conversation-only context: never promote the Sphere's own words to child facts.
export type RecentVoiceDialogue = {
  id: string;
  date: string;
  source: "dialogue_only";
  lines: DialogueLine[];
};

function seedNumber(seed: string) {
  let number = 0;
  for (const character of seed) number = (number * 31 + character.charCodeAt(0)) >>> 0;
  return number;
}

// Worlds next to a child's own interests. Tonight's talk always starts from an interest
// the child already has; a neighbouring world is only a spare direction when that one did
// not catch, and becomes an interest when the child himself speaks of it with pull.
// Each suits a span of ages and is open to every child of that age: the voice model picks
// by the child himself, never by this table.
type CuriosityVector = {
  id: string;
  from: number;
  to: number;
  name: string;
  theme: string;
};
const OLDEST = 99;
const vectors: CuriosityVector[] = [
  // Up to five: the world one can touch and point at.
  { id: "animal-homes", from: 0, to: 5, name: "как живут звери", theme: "звери и птицы: кто где спит, как прячется, строит дом и зовёт своих" },
  { id: "big-machines", from: 0, to: 6, name: "большие машины", theme: "большие машины — экскаватор, подъёмный кран, пожарная машина, поезд — и что у каждой самое сильное" },
  { id: "water-ice", from: 0, to: 5, name: "вода и лёд", theme: "вода и лёд: ручьи, сосульки, лужи, кораблики, почему лёд плавает" },
  { id: "growing", from: 0, to: 5, name: "что как растёт", theme: "что как растёт: семечко, гриб, ягода, дерево-великан" },
  { id: "sky-lights", from: 0, to: 6, name: "что видно на небе", theme: "что видно на небе: луна, звёзды, радуга, самолёт и его след" },
  { id: "sea-shore", from: 0, to: 6, name: "морской берег", theme: "морской берег: ракушки, крабы, киты, маяк" },
  { id: "baby-animals", from: 0, to: 5, name: "детёныши зверей", theme: "детёныши и их мамы: как они учатся ходить, плавать и летать" },
  // Six to eight: rules, tests and the physics of things.
  { id: "lost-cities", from: 6, to: 10, name: "затерянные города и пещеры", theme: "затерянные города, пещеры с огромными кристаллами, пирамиды с потайными ходами" },
  { id: "elements", from: 6, to: OLDEST, name: "вулканы, гейзеры и льды", theme: "вулканы, гейзеры, ледники, северное сияние и полярные экспедиции на ледоколах" },
  { id: "rare-craft", from: 6, to: 10, name: "необычные аппараты", theme: "необычные аппараты: батискаф, дирижабль, поезд на магнитной подушке, вездеход" },
  { id: "trails", from: 6, to: OLDEST, name: "шифры и следы", theme: "шифры, тайные знаки, следы зверей, путь по звёздам и компасу" },
  { id: "deep-sea", from: 6, to: OLDEST, name: "глубины океана", theme: "глубины океана: светящиеся рыбы, осьминоги, затонувшие корабли" },
  { id: "space", from: 6, to: OLDEST, name: "космос вблизи", theme: "космос вблизи: марсоходы, кольца Сатурна, жизнь на станции в невесомости" },
  { id: "animal-records", from: 5, to: 10, name: "звери-рекордсмены", theme: "звери-рекордсмены: кто быстрее всех, кто видит в темноте, кто строит плотины и мосты" },
  { id: "ancient-finds", from: 5, to: 10, name: "динозавры и древние находки", theme: "динозавры и древние находки: кости, следы в камне, янтарь" },
  { id: "backstage", from: 6, to: OLDEST, name: "как делают мультфильмы и трюки", theme: "как делают мультфильмы, цирковые трюки и театральные превращения" },
  { id: "working-animals", from: 6, to: 10, name: "звери-помощники", theme: "звери, которые работают вместе с людьми: лошади, собаки-спасатели, дельфины" },
  { id: "sport-records", from: 6, to: OLDEST, name: "спорт и рекорды", theme: "спорт и рекорды: скорость, лёд, высота и хитрые приёмы мастеров" },
  { id: "great-builds", from: 6, to: OLDEST, name: "великие постройки", theme: "великие постройки: мосты, маяки, башни, замки и как их возводили" },
  { id: "treasures", from: 6, to: 10, name: "клады и метеориты", theme: "клады, самоцветы и метеориты: где их находят и по чему узнают" },
  // Nine and older: how it really works, honest riddles.
  { id: "engineering", from: 9, to: OLDEST, name: "как устроены большие машины", theme: "как устроены ракета, подводная лодка, гидростанция и небоскрёб" },
  { id: "investigation", from: 9, to: OLDEST, name: "настоящие расследования", theme: "настоящие загадки и расследования: отпечатки, шифровки, улики" },
  { id: "expeditions", from: 9, to: OLDEST, name: "великие экспедиции", theme: "великие экспедиции: полюса, Эверест, кругосветные плавания" },
  { id: "phenomena", from: 8, to: OLDEST, name: "опыты и явления", theme: "опыты и явления: магниты, молнии, оптические обманы, невесомость" },
  { id: "animal-minds", from: 8, to: OLDEST, name: "ум животных", theme: "ум животных: вороны, осьминоги, дельфины и их хитрости" },
  { id: "ancient-makers", from: 9, to: OLDEST, name: "изобретения древних", theme: "древние цивилизации и их изобретения: водопроводы, календари, механизмы" },
  { id: "film-craft", from: 9, to: OLDEST, name: "как снимают кино", theme: "как снимают кино: декорации, трюки, спецэффекты, озвучка" },
];

export type TalkChild = { name: string; age: number };

// Worlds for this child tonight: suited to the age, different from call to call.
export function curiosityVectors(seed: string, child: TalkChild | null, count = 3) {
  const suited = vectors.filter(
    (vector) => !child || (child.age >= vector.from && child.age <= vector.to),
  );
  const pool = suited.length ? suited : vectors;
  const start = seedNumber(seed) % pool.length;
  // A stride coprime with the pool size walks the whole pool before repeating.
  const stride = [5, 7, 3, 2].find((step) => gcd(step, pool.length) === 1) ?? 1;
  return Array.from(
    { length: Math.min(count, pool.length) },
    (_, index) => pool[(start + index * stride) % pool.length],
  ).filter((vector) => vector !== undefined);
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

export function conversationDirection(seed: string, child: TalkChild | null = null) {
  const worlds = curiosityVectors(seed, child)
    .map((vector) => vector.theme)
    .join("; ");
  return `Сегодня легко начать с storyInterest. Рядом есть и другие темы, если захочется: ${worlds}. recentDialogue и recentStories — прошлые вечера и сказки, чтобы не повторяться.`;
}

// Used only when the call's memory could not be read; a real call opens with sphereOpening.
export const SPHERE_OPENING =
  "Поздоровайся, поделись удивительным достоверным фактом и дай выбор из двух направлений без деталей: одно развивает тему, второе раскрывает конкретное приключение и формирует альтернативную искру для сказки из совсем другой темы вне этого факта и разговора.";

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
const CHILD_PLAN_DAYS = EVENT_MEMORY_DAYS;
// A call this long after the one that first spoke of an awaited event is a later evening.
const FOLLOW_UP_AFTER_MS = 12 * 3_600_000;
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

// The shortest opening command: everything it needs is in the brief.
export const OPENING_FROM_BRIEF =
  "Начни разговор сейчас: поздоровайся тепло и коротко и возьми первый подходящий вариант из «Первой реплики».";

export type SphereOpening = {
  // "parent": the greeting leads with fresh news about the child, which is let go after
  // his answer. "awaited": a due or undated event can lead a standalone question.
  // "default": the greeting opens
  // straight with tonight's hook.
  kind: "parent" | "awaited" | "default";
  // Sent as the greeting command; always within OPENING_COMMAND_BYTES.
  command: string;
  // Appended to the session instructions; the command refers to it by name.
  brief: string;
};

// The server, not the voice model, decides what the first words are about: fresh news
// about the child, something awaited whose day has come, else tonight's hook: a way into
// his interest that changes from call to call. What the child talked about last time is background knowledge, never
// the obligatory start: yesterday's topic opening today's talk was met with «опять». The model only judges meaning
// (is this news about the child, was it already greeted with) from the text given here.
export function sphereOpening({
  parentNotes,
  voiceNotes,
  recentDialogue,
  now,
  timeZone = "UTC",
  interest,
  spokenHistory,
}: {
  // Tonight's theme, named in the opening itself so the voice does not pick another.
  interest?: string | null;
  parentNotes: { date: string | null; statement: string }[];
  voiceNotes: {
    date: string;
    statements: string;
    about?: string;
    when?: "past" | "now" | "ahead";
    imagined?: true;
  }[];
  recentDialogue: RecentVoiceDialogue[];
  // First/last spoken call of each recent local day, independent of the transcript window.
  spokenHistory?: string[];
  now: number;
  timeZone?: string;
  child?: TalkChild | null;
}): SphereOpening {
  const age = (date: string | null) => (date ? calendarDaysAgo(date, now, timeZone) : null);
  const theme = interest?.trim() ? clip(interest, 60) : "";
  const hook = theme
    ? `начни разговор с темы ${theme}: поделись достоверным удивительным фактом по теме и открой выбор из двух направлений без деталей: первое развивает этот факт, второе раскрывает конкретное приключение и формирует альтернативную искру для сказки из совсем другой темы вне этого факта и разговора.`
    : "поделись удивительным достоверным фактом и предложи выбор из двух направлений без деталей: одно развивает тему, второе раскрывает конкретное приключение и формирует альтернативную искру для сказки из совсем другой темы вне этого факта и разговора.";
  const timing = (text: string, date: string | null) => {
    const event = eventCalendar(text, date, now, timeZone);
    return `Записано: ${event.sourceDate ?? "дата неизвестна"}. ${event.guidance}`;
  };
  // The last call in which the Sphere actually spoke had everything known before it at
  // hand: news written earlier and the notes of earlier talks have had their greeting.
  // A memory is shown once, so only what arrived since then can open this call.
  const spokenAt = (spokenHistory ?? recentDialogue
    .filter((call) => call.lines.some((line) => line.role === "assistant"))
    .map((call) => call.date))
    .map((date) => Date.parse(date)).filter(Number.isFinite).sort((a, b) => a - b);
  const greetedAt = spokenAt.at(-1) ?? Number.NaN;
  const unseen = (date: string | null) =>
    !Number.isFinite(greetedAt) || (date !== null && Date.parse(date) >= greetedAt);
  // Something that was still ahead is worth one question once its day has come, and only
  // one: dated plans wait for the event's calendar day; vague plans keep the legacy
  // later-evening window. Once an eligible call has spoken, the callback is used.
  const followUpOpen = (date: string | null, text: string) => {
    const since = date ? Date.parse(date) : Number.NaN;
    if (!Number.isFinite(since)) return false;
    const event = eventCalendar(text, date, now, timeZone);
    const eventDate = event.eventDate;
    if (eventDate && event.relativeDay !== null) {
      if (event.relativeDay > 0) return false;
      return !eventWasCovered(text, date, spokenAt, now, timeZone);
    }
    const first = spokenAt.find((at) => at >= since) ?? since;
    return !spokenAt.some((at) => at - first >= FOLLOW_UP_AFTER_MS);
  };
  const news = parentNotes
    .flatMap((note) => {
      const days = age(note.date);
      return days !== null && days <= PARENT_NEWS_DAYS && unseen(note.date) && note.statement.trim()
        ? [{ days, text: note.statement, date: note.date }]
        : [];
    })
    .slice(-3)
    .reverse();
  // News already greeted with may describe an awaited event. Its exact relative date
  // is resolved by code; ambiguous timing never becomes a claim of completion.
  const expected = parentNotes
    .flatMap((note) => {
      const days = age(note.date);
      return days !== null &&
        days >= 1 &&
        days <= CHILD_PLAN_DAYS &&
        !unseen(note.date) &&
        eventCalendar(note.statement, note.date, now, timeZone).eventDate !== null &&
        followUpOpen(note.date, note.statement) &&
        note.statement.trim()
        ? [{ days, text: note.statement, date: note.date }]
        : [];
    })
    .slice(-2)
    .reverse();
  const heard = voiceNotes.flatMap((note) => {
    const days = age(note.date);
    return days !== null && note.statements.trim() ? [{ ...note, days }] : [];
  });
  // What he was looking forward to: worth one question once its day has come.
  const ahead = heard
    .filter(
      (note) =>
        !note.imagined && note.when === "ahead" && note.days <= CHILD_PLAN_DAYS &&
        followUpOpen(note.date, note.statements),
    )
    .slice(-3);
  const awaited = ahead.length > 0 || expected.length > 0;
  const greetings = recentDialogue.slice(-15).flatMap((call) => {
    const first = dialogueTurns(call.lines).find((line) => line.role === "assistant");
    const days = age(call.date);
    return first && days !== null ? [`(${when(days)}) «${clip(first.text, 200)}»`] : [];
  });
  const variants: string[] = [];
  if (news.length)
    variants.push(
      `Свежее о ребёнке, от новых к старым: ${news
        .map((note) => `«${clip(note.text, 400)}» ${timing(note.text, note.date)}`)
        .join(
          "; ",
        )}. Если это новость о нём самом — скажи о ней по-дружески и задай один лёгкий вопрос.`,
    );
  if (expected.length)
    variants.push(
      `Ты уже знал о ребёнке: ${expected
        .map((note) => `«${clip(note.text, 300)}» ${timing(note.text, note.date)}`)
        .join(
          "; ",
        )}. Если это ожидаемое событие о нём — задай один вопрос с учётом указанного срока.`,
    );
  if (ahead.length)
    variants.push(
      `Ребёнок сам ждал: ${ahead
        .map(
          (note) =>
            `${note.about ? `${clip(note.about, 160)}: ` : ""}«${clip(note.statements, 300)}» ${timing(note.statements, note.date)}`,
        )
        .join(
          "; ",
        )}. Назови событие и задай один вопрос с учётом указанного срока.`,
    );
  // A greeting about the child's own news stands alone: the hook is the next reply,
  // so it is not combined with the memory question here.
  if (!news.length && !awaited)
    variants.push(
      `${hook[0]?.toUpperCase() ?? ""}${hook.slice(1)}`,
    );
  else
    variants.push(
      `Ничего не подошло — ${hook}`,
    );
  const kind = news.length ? "parent" : awaited ? "awaited" : "default";
  const brief = [
    "Первая реплика этого разговора. Поздоровайся одной тёплой короткой репликой и возьми первый подходящий вариант; говори о деле как друг, который сам в курсе. Приветствие о событии — отдельная реплика; к storyInterest перейди после ответа ребёнка.",
    ...variants.map((text, index) => `${index + 1}) ${text}`),
    greetings.length
      ? `Твои недавние приветствия: ${greetings.join("; ")}. Сегодня начни по-другому.`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const top = news[0]?.text;
  // The command only says which variant of the brief leads; the wording and
  // the checks live in the brief. Its fixed part is short and the quote takes
  // what room is left, so the command fits the provider's cap whatever the memory holds.
  // Beside an awaited event the whole hook may not fit: the brief holds it as its
  // last variant, so the command points there instead of dropping the event.
  const awaitedLead =
    "Поздоровайся одной фразой. Есть в «Первой реплике» ожидаемое событие — назови его и спроси о нём с учётом срока. Иначе ";
  const otherwise =
    bytes(awaitedLead + hook) <= OPENING_COMMAND_BYTES
      ? hook
      : "возьми последний вариант «Первой реплики».";
  const command = (quote: string) =>
    !top
      ? awaited
        ? `${awaitedLead}${otherwise}`
        : `Поздоровайся и ${hook}`
      : `Поздоровайся тепло и коротко: «${quote}». Один простой короткий вопрос с учётом срока из «Первой реплики».`;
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
export function lastTalk(recent: RecentVoiceDialogue[], now: number, timeZone = "UTC") {
  const call = recent.at(-1);
  if (!call) return null;
  const said = dialogueTurns(call.lines)
    .filter((line) => line.role === "user")
    .map((line) => line.text);
  return said.length
    ? { daysAgo: calendarDaysAgo(call.date, now, timeZone), childSaid: clip(said.join(" / "), 1800) }
    : null;
}
export const HANDOFF_SAFETY_MS = 90_000;

// A talk cut short (a phone call, a hidden page, a lost link) and continued the same
// evening opens without a greeting: the Sphere says it is back and goes on from where
// it stopped. Its last question is quoted when it fits the command.
const RESUME_LEAD =
  "Разговор продолжается после паузы: скажи «Ты вернулся, я тебя очень ждал!» и ";
export const RESUME_BRIEF =
  "Это продолжение прерванного разговора: interruptedTalk — то, что вы уже сказали друг другу. Продолжай с того же места.";
function closingSentences(text: string, limit: number) {
  const sentences = oneLine(text).split(/(?<=[.!?…])\s+/u);
  let kept = "";
  for (let index = sentences.length - 1; index >= 0; index--) {
    const next = kept ? `${sentences[index]} ${kept}` : (sentences[index] ?? "");
    if ([...next].length > limit) break;
    kept = next;
  }
  return kept;
}
export function talkResumption(lines: { role: "user" | "assistant"; text: string }[]): SphereOpening {
  const last = dialogueTurns(lines).at(-1);
  const question = last?.role === "assistant" ? closingSentences(last.text, 110) : "";
  const command =
    last?.role === "assistant"
      ? `${RESUME_LEAD}повтори свой последний вопрос${question ? `: «${question}»` : ""}.`
      : `${RESUME_LEAD}ответь на последние слова ребёнка.`;
  return { kind: "default", command, brief: RESUME_BRIEF };
}

// «Pixar minimal» experiment (owner, 6 Dec 2026): the voice model leads the talk freely;
// nothing names its steps. The orchestrator only reminds it once to invite the child when
// he has told his own but was not invited, or the talk has run long. Only his «yes» (or
// his own request) starts the tale.
export const STORY_OFFER_MIN_TURNS = 2;
export const STORY_OFFER_TURNS = 4;
// Within OPENING_COMMAND_BYTES.
export const INVITE_STEP_NOTE =
  "Образ сложился: по-дружески предложи сказку про то, что сегодня зацепило.";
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
  "Ребёнок закончил говорить и ждёт твоего ответа. Сразу подхвати его последние слова: откликнись по-дружески и оставь ему следующий ход.";

// A child in a quiet room does not fill a pause: after a reply that asked nothing he
// waits for the rest. The browser reports real silence at the open microphone and the
// relay asks the voice model to carry on. Bounded per stretch of silence, so a child who
// has fallen asleep or left is not talked at.
export const CHILD_QUIET_MS = 7000;
export const QUIET_CONTINUATIONS = 2;
// The first silence: the question was too much to hold by ear, so the same one comes
// back small. The second: he wants to listen, not to answer.
export const CHILD_QUIET_NUDGE =
  "Ребёнок молчит: вопрос оказался трудным. Ничего нового не начинай. Одной короткой фразой спроси о том же совсем просто, чтобы хватило одного слова.";
export const CHILD_QUIET_LAST =
  "Он снова молчит: ему хочется слушать, а не отвечать. Больше не расспрашивай. Одной тёплой фразой скажи, что у тебя для него сказка, и спроси только: рассказывать?";
export const quietNudge = (continued: number) =>
  continued === 0 ? CHILD_QUIET_NUDGE : CHILD_QUIET_LAST;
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

// The words spoken between the talk and the tale (settle in, close your eyes). Invalid speech degrades
// to the continuous music bed, never to assembled stock lines.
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

// What the Sphere says while the story is written: a calm lead-in. The tale itself,
// opening included, is the author's.
export const WAITING_RITUAL_LINES = 4;
export function storyWaitingLines(candidates: string[], _previous: string[] = []) {
  return candidates
    .map((line) => line.trim())
    .filter(
      (line) =>
        Boolean(line) &&
        line.length <= WAITING_LINE_CHARS &&
        speechPayload(line) &&
        /[.!?…][»”"]?$/u.test(line),
    )
    .slice(0, WAITING_RITUAL_LINES);
}
