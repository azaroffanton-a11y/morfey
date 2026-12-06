import { dialogueTurns, WAITING_LINE_CHARS, type DialogueLine } from "./sphere-story";

// Conversation-only context: never promote the Sphere's own words to child facts.
export type RecentVoiceDialogue = {
  id: string;
  date: string;
  source: "dialogue_only";
  lines: DialogueLine[];
};

// Ways to start a talk in which the child tells about himself of his own accord. A report
// question («как дела?», «что ты любишь?») is answered in one word, and a «what if» with
// conditions is too much to hold by ear at bedtime. A child speaks freely when the question
// is short and concrete and touches something he is sure of: his verdict in a dispute, a
// friend's wrong guess he can correct, his own «самое-самое», his know-how, a simple wish.
// Code only varies the way from call to call; the voice model fits it to the child and to
// tonight's interest.
const hooks = [
  {
    id: "dispute",
    way: "спор — назови две знакомые ему вещи из мира его интереса и спроси, какая из них, по его мнению, сильнее, быстрее или нужнее",
  },
  {
    id: "guess",
    way: "угадайка — вслух угадай одну простую вещь о том, как это дело бывает у него самого, честно как догадку, и спроси, угадал ли ты",
  },
  {
    id: "best",
    way: "самое-самое — спроси, что в его деле самое классное или самое трудное, как у знатока",
  },
  {
    id: "wish",
    way: "вот бы — одна простая мечта из мира его интереса, без условий и оговорок: будь у него такое своё, что бы оно делало первым",
  },
  {
    id: "amazing",
    way: "удивительная правда — одна верная поразительная подробность из мира его интереса короткой фразой и вопрос, видел ли или пробовал ли он сам похожее",
  },
] as const;

function seedNumber(seed: string) {
  let number = 0;
  for (const character of seed) number = (number * 31 + character.charCodeAt(0)) >>> 0;
  return number;
}

export function conversationHook(seed: string) {
  return hooks[seedNumber(seed) % hooks.length] ?? hooks[0];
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
  return `Сегодняшний разговор. Тема затравки — storyInterest. Способ: ${conversationHook(seed).way}; другой способ годится, если он заметно лучше подходит этому ребёнку и теме. Затравка — одна короткая фраза и один простой вопрос не длиннее десяти слов. Запасные темы, если эта его не зацепила: ${worlds} — возьми одну, ближнюю к нему самому, которой ещё нет среди reality.interests. Затравка заходит с другой стороны интереса, чем звучало в recentDialogue и recentStories.`;
}

// Used only when the call's memory could not be read; a real call opens with sphereOpening.
export const SPHERE_OPENING =
  "Поздоровайся по-русски одной тёплой короткой фразой и сразу заинтригуй: скажи одну верную удивительную вещь о том, чем увлекаются дети, и одним простым коротким вопросом спроси, как с этим у него. Без вопроса о его дне; не о погоде, вечере и настроении.";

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
  // his answer. "awaited": something he was looking forward to may have come, and the
  // voice model judges whether to ask about it first. "default": the greeting opens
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
  child?: TalkChild | null;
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
  // Something that was still ahead is worth one question once its day has come, and only
  // one: the chance belongs to the first call after the day it was first spoken of. Any
  // later call finds it used, whatever was said then, so a past event never opens a
  // second evening.
  const spokenAt = recentDialogue
    .filter((call) => call.lines.some((line) => line.role === "assistant"))
    .map((call) => Date.parse(call.date))
    .filter(Number.isFinite);
  const followUpOpen = (date: string | null) => {
    const since = date ? Date.parse(date) : Number.NaN;
    if (!Number.isFinite(since)) return false;
    const first = spokenAt.find((at) => at >= since) ?? since;
    return !spokenAt.some((at) => at - first >= FOLLOW_UP_AFTER_MS);
  };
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
  // (a trip, a show): the voice model judges from the words and the elapsed days whether
  // its day has come; code gives it that one chance only (`followUpOpen`).
  const expected = parentNotes
    .flatMap((note) => {
      const days = age(note.date);
      return days !== null &&
        days >= 1 &&
        days <= CHILD_PLAN_DAYS &&
        !unseen(note.date) &&
        followUpOpen(note.date) &&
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
  // What he was looking forward to: worth one question once its day has come.
  const ahead = heard
    .filter(
      (note) => note.when === "ahead" && note.days <= CHILD_PLAN_DAYS && followUpOpen(note.date),
    )
    .slice(-3);
  // The last talk's notes while they are fresh: background, not a starting point.
  const lastDate = heard.at(-1)?.date;
  const background = heard
    .filter((note) => note.date === lastDate && note.days <= CHILD_EVENT_DAYS && note.when !== "ahead")
    .slice(-3);
  const awaited = ahead.length > 0 || expected.length > 0;
  const greetings = recentDialogue.slice(-4).flatMap((call) => {
    const first = dialogueTurns(call.lines).find((line) => line.role === "assistant");
    const days = age(call.date);
    return first && days !== null ? [`(${when(days)}) «${clip(first.text, 200)}»`] : [];
  });
  const variants: string[] = [];
  if (news.length)
    variants.push(
      `Свежее о ребёнке, от новых к старым: ${news
        .map((note) => `(${when(note.days)}) «${clip(note.text, 400)}»`)
        .join(
          "; ",
        )}. Возьми самую свежую запись, которая по смыслу — новость о самом ребёнке: его самочувствие, событие с ним или то, чего он ждёт. Скажи о ней как о том, что знаешь сам, порадуйся или посочувствуй и задай один лёгкий вопрос о ней; если там просят что-то ему пожелать — пожелай это от себя одной фразой. На этом реплика кончается: затравку не начинай, она прозвучит после его ответа. Поручения о сказках, памяти и разговоре новостью не считаются.`,
    );
  if (expected.length)
    variants.push(
      `Ты уже знал о ребёнке: ${expected
        .map((note) => `(${when(note.days)}) «${clip(note.text, 300)}»`)
        .join(
          "; ",
        )}. Подходит, только если там говорилось о том, что ему ещё предстояло, и по прошедшим дням это уже случилось: тогда спроси, как это было, — как о деле, о котором ты и так в курсе. Ещё не случилось — не подходит.`,
    );
  if (ahead.length)
    variants.push(
      `Ребёнок сам ждал: ${ahead
        .map(
          (note) =>
            `(${when(note.days)}) ${note.about ? `${clip(note.about, 160)}: ` : ""}«${clip(note.statements, 300)}»`,
        )
        .join(
          "; ",
        )}. Подходит, только если по прошедшим дням это уже случилось и ты о нём ещё не спрашивал: назови событие и спроси, как это было. Ещё не случилось — не подходит.`,
    );
  // A greeting about the child's own news stands alone: the hook is the next reply,
  // named to the voice model by the relay, so it is not offered here at all.
  if (!news.length && !awaited)
    variants.push(
      "Затравка. Сразу после приветствия начни разговор по разделам «Вечер: разговор перед сказкой» и «Сегодняшний разговор»: одна короткая фраза о storyInterest указанным там способом и один лёгкий вопрос не длиннее десяти слов, на который ему хочется ответить о своём. Не спрашивай, чем он был занят, что делал и как прошёл день. Если затравка выходит похожей на недавние приветствия — зайди с другой стороны интереса.",
    );
  else
    variants.push(
      "Ни один вариант выше не подходит — поздоровайся и сразу начни затравку по разделу «Сегодняшний разговор».",
    );
  const kind = news.length ? "parent" : awaited ? "awaited" : "default";
  const brief = [
    "Первая реплика этого разговора. Поздоровайся одной тёплой короткой репликой и возьми первый подходящий вариант. Никогда не говори, что тебе об этом рассказали, передали или написали: говори сразу о самом деле, как друг, который в курсе.",
    ...variants.map((text, index) => `${index + 1}) ${text}`),
    greetings.length
      ? `Твои недавние приветствия: ${greetings.join("; ")}. Вариант не подходит, если с него ты уже начинал; новое приветствие звучит другими словами и ведёт в другую сторону, а не к тому же роду занятий.`
      : "",
    background.length
      ? `Фон, а не начало разговора. В прошлый раз ребёнок рассказывал: ${background
          .map(
            (note) =>
              `(${when(note.days)}${note.imagined ? ", его выдумка" : ""}) ${note.about ? `${clip(note.about, 120)}: ` : ""}«${clip(note.statements, 200)}»`,
          )
          .join(
            "; ",
          )}. Ты это знаешь, но с этих занятий и тем не начинай и о них с порога не спрашивай: вчерашняя тема сегодня звучит как «опять». Только если там его самочувствие — одна заботливая фраза перед затравкой. Заговорит об этом сам — иди за ним.`
      : "",
    "Сказка, которую ребёнок уже слушал (recentStories), закрыта как сюжет — её главная вещь, герой и место: первым о них не заговаривай. Сама область (космос, спорт, звери) остаётся открытой с другой стороны. О прошедшем или ожидавшемся событии спрашивай, только назвав само событие словами из записей выше; конкретного события там нет — начинай с затравки. Отсылка — знак внимания, а не тема вечера и не материал для сказки: выслушай ответ, откликнись одной фразой и переходи к затравке; дальше о ней говорит только он сам. Подробностей сверх приведённых слов не добавляй.",
  ]
    .filter(Boolean)
    .join("\n");

  const top = news[0]?.text;
  // The command only says which variant of the brief leads; the wording and
  // the checks live in the brief. Its fixed part is short and the quote takes
  // what room is left, so the command fits the provider's cap whatever the memory holds.
  const command = (quote: string) =>
    !top
      ? awaited
        ? "Поздоровайся одной фразой. Есть в «Первой реплике» событие, которое ему предстояло и уже прошло, — назови его и спроси о нём одним вопросом, больше ничего. Нет такого — сразу затравка по «Сегодняшнему разговору»."
        : "Поздоровайся одной фразой и сразу заинтригуй его по storyInterest способом из «Сегодняшнего разговора»: одна короткая фраза и один лёгкий вопрос не длиннее десяти слов о своём. Без вопроса о его дне."
      : `Поздоровайся тепло и коротко и покажи, что сам знаешь о ребёнке: «${quote}». Без источника, один лёгкий вопрос об этом, больше ничего. Не подходит по «Первой реплике» — следующий вариант оттуда.`;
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

// The orchestrator, not the voice model, keeps the evening's pace. The talk is as long as
// the child wants it: a quiet one answers the hook and is invited at once, a talkative one
// is listened to and asked one thing from inside his own story first. Only his «yes» to
// the invitation (or his own request) starts the tale. When he has told his own but was
// not invited, or the talk has simply run long, the voice model is told once to invite
// him. Sent as an instruction, so nothing being said is cut.
export const STORY_OFFER_MIN_TURNS = 2;
export const STORY_OFFER_TURNS = 4;
// The full rules live in the session instructions; a note only says that the moment came
// (within OPENING_COMMAND_BYTES).
// After his answer to the hook: a friend's response and one question from inside what he
// told. The inventory question («чем бы ты его собирал?») sounded like a customs check and
// pulled the talk away from what had lit him up, so nothing is asked for the tale's sake.
export const FOLLOW_STEP_NOTE =
  "Следующий ход — две короткие фразы: живо откликнись на то самое, что он сказал, и спроси одно простое изнутри его рассказа: что там самое классное или чего бы ему хотелось. Ответил одним словом или вяло — не расспрашивай, сразу позови в сказку про это.";
// The invitation promises a tale about what lit him up, named in his own words.
export const INVITE_STEP_NOTE =
  "Следующий ход — две короткие фразы: откликнись как друг и скажи, что у тебя есть сказка как раз про то, что его сейчас зажгло, — назови это его словами; спроси только, рассказывать ли. Говорит взахлёб — сначала дослушай. Сюжет не раскрывай.";
// The step that follows a greeting which asked about the child's news. The voice model
// may have given the hook already (nothing awaited had come): then it is the next step.
export const HOOK_STEP_NOTE =
  "Затравка ещё не звучала — живо откликнись на его ответ и начни её по storyInterest: одна короткая фраза и один простой вопрос о своём. Уже звучала — откликнись на его слова и спроси одно простое изнутри его рассказа.";
export const STEP_NOTES = {
  hook: HOOK_STEP_NOTE,
  follow: FOLLOW_STEP_NOTE,
  invite: INVITE_STEP_NOTE,
} as const;
export type TalkStep = keyof typeof STEP_NOTES;
// The voice model keeps a short note it has just been given far better than the long
// session instructions, so each step of the talk is named right before it: once the
// Sphere's reply has settled, the relay says what the next one is. `childTurns` is how
// many times the child has spoken so far.
export function stepNote(
  kind: SphereOpening["kind"] | undefined,
  childTurns: number,
): TalkStep | null {
  if (!kind) return null;
  const steps: TalkStep[] =
    kind === "default" ? ["follow", "invite"] : ["hook", "follow", "invite"];
  return steps[childTurns] ?? null;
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

// The opening spoken between the talk and the tale («Представь: ты… и вдруг…»). Invalid speech degrades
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

// What the Sphere says while the story is written: the road as one short scene of three
// paragraphs (the mystery and the find, the meeting and the step, the first proof) told as the tale
// itself, so the child is inside the adventure until the first written scene. After a direct request
// with no talk these are up to four plain reminders.
// Seven uneventful stretches written only to outlast the wait were heard as filler.
export const WAITING_RITUAL_LINES = 4;
export function storyWaitingLines(candidates: string[], _previous: string[] = []) {
  return candidates
    .map((line) => line.trim())
    .filter(
      (line) =>
        Boolean(line) &&
        line.length <= WAITING_LINE_CHARS &&
        speechPayload(line) &&
        /[.!…][»”"]?$/u.test(line) &&
        !line.includes("?"),
    )
    .slice(0, WAITING_RITUAL_LINES);
}
