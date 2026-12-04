import { dialogueTurns, type DialogueLine } from "./sphere-story";
import { resolveChildGender, type ChildGender } from "./child-phonetics";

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
export function chooseConversationTopics(seed: string, count = 2) {
  const start = seedNumber(seed) % topics.length;
  return topics
    .map((_, index) => topics[(start + index * 3) % topics.length] ?? topics[0])
    .slice(0, count);
}

// Worlds next to a child's own interests: where the Sphere can bring a surprising true
// detail from, so an interest is a direction of curiosity and not a subject to report on.
// Each suits a span of ages; `lean` only makes a world come up for the children it more
// often delights — the child's own interests always outrank it, and the voice model picks
// by the child, not by this table. `name` is the short form used in the greeting command.
type CuriosityVector = {
  id: string;
  from: number;
  to: number;
  lean?: ChildGender;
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
  { id: "baby-animals", from: 0, to: 5, lean: "female", name: "детёныши зверей", theme: "детёныши и их мамы: как они учатся ходить, плавать и летать" },
  // Six to eight: rules, tests and the physics of things.
  { id: "lost-cities", from: 6, to: 10, name: "затерянные города и пещеры", theme: "затерянные города, пещеры с огромными кристаллами, пирамиды с потайными ходами" },
  { id: "elements", from: 6, to: OLDEST, name: "вулканы, гейзеры и льды", theme: "вулканы, гейзеры, ледники, северное сияние и полярные экспедиции на ледоколах" },
  { id: "rare-craft", from: 6, to: 10, lean: "male", name: "необычные аппараты", theme: "необычные аппараты: батискаф, дирижабль, поезд на магнитной подушке, вездеход" },
  { id: "trails", from: 6, to: OLDEST, name: "шифры и следы", theme: "шифры, тайные знаки, следы зверей, путь по звёздам и компасу" },
  { id: "deep-sea", from: 6, to: OLDEST, name: "глубины океана", theme: "глубины океана: светящиеся рыбы, осьминоги, затонувшие корабли" },
  { id: "space", from: 6, to: OLDEST, name: "космос вблизи", theme: "космос вблизи: марсоходы, кольца Сатурна, жизнь на станции в невесомости" },
  { id: "animal-records", from: 5, to: 10, name: "звери-рекордсмены", theme: "звери-рекордсмены: кто быстрее всех, кто видит в темноте, кто строит плотины и мосты" },
  { id: "ancient-finds", from: 5, to: 10, name: "динозавры и древние находки", theme: "динозавры и древние находки: кости, следы в камне, янтарь" },
  { id: "backstage", from: 6, to: OLDEST, lean: "female", name: "как делают мультфильмы и трюки", theme: "как делают мультфильмы, цирковые трюки и театральные превращения" },
  { id: "working-animals", from: 6, to: 10, lean: "female", name: "звери-помощники", theme: "звери, которые работают вместе с людьми: лошади, собаки-спасатели, дельфины" },
  { id: "sport-records", from: 6, to: OLDEST, name: "спорт и рекорды", theme: "спорт и рекорды: скорость, лёд, высота и хитрые приёмы мастеров" },
  { id: "great-builds", from: 6, to: OLDEST, name: "великие постройки", theme: "великие постройки: мосты, маяки, башни, замки и как их возводили" },
  { id: "treasures", from: 6, to: 10, name: "клады и метеориты", theme: "клады, самоцветы и метеориты: где их находят и по чему узнают" },
  // Nine and older: how it really works, honest riddles.
  { id: "engineering", from: 9, to: OLDEST, lean: "male", name: "как устроены большие машины", theme: "как устроены ракета, подводная лодка, гидростанция и небоскрёб" },
  { id: "investigation", from: 9, to: OLDEST, name: "настоящие расследования", theme: "настоящие загадки и расследования: отпечатки, шифровки, улики" },
  { id: "expeditions", from: 9, to: OLDEST, name: "великие экспедиции", theme: "великие экспедиции: полюса, Эверест, кругосветные плавания" },
  { id: "phenomena", from: 8, to: OLDEST, name: "опыты и явления", theme: "опыты и явления: магниты, молнии, оптические обманы, невесомость" },
  { id: "animal-minds", from: 8, to: OLDEST, name: "ум животных", theme: "ум животных: вороны, осьминоги, дельфины и их хитрости" },
  { id: "ancient-makers", from: 9, to: OLDEST, name: "изобретения древних", theme: "древние цивилизации и их изобретения: водопроводы, календари, механизмы" },
  { id: "film-craft", from: 9, to: OLDEST, lean: "female", name: "как снимают кино", theme: "как снимают кино: декорации, трюки, спецэффекты, озвучка" },
];

export type TalkChild = { name: string; age: number };

// Worlds for this child tonight: suited to the age, different from call to call.
export function curiosityVectors(seed: string, child: TalkChild | null, count = 3) {
  const gender = child ? resolveChildGender(child.name) : null;
  const suited = vectors.filter(
    (vector) =>
      (!child || (child.age >= vector.from && child.age <= vector.to)) &&
      (!vector.lean || !gender || vector.lean === gender),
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

// Known interests and neighbouring worlds take turns leading the talk.
const vectorMoves = [
  "Сегодня веди от его известного интереса, но с новой стороны, о которой вы ещё не говорили; соседние миры — в запасе.",
  "Сегодня принеси находку из соседнего мира; его известные интересы — в запасе, на случай если он сам к ним повернёт.",
  "Сегодня соедини его известный интерес с соседним миром в одной находке.",
] as const;
export function vectorMove(seed: string) {
  return vectorMoves[Math.floor(seedNumber(seed) / 7) % vectorMoves.length] ?? vectorMoves[0];
}

export function conversationDirection(seed: string, child: TalkChild | null = null) {
  const worlds = curiosityVectors(seed, child)
    .map((vector) => vector.theme)
    .join("; ");
  const sides = chooseConversationTopics(seed)
    .map((topic) => topic.focus)
    .join("; ");
  return `Векторы. Только его интересы (reality.interests), новый интерес из его слов и соседние с ними миры задают направление разговора. Факты (reality.facts) — лишь проверка правдоподобия уместной детали, не источник вектора; стороны жизни ниже можно узнать по ходу, но не брать темами. Соседние миры на сегодня: ${worlds}. Возьми тот, что ближе к его интересам, возрасту и к нему самому; подходящего нет — найди соседний сам по тому же принципу. ${vectorMove(seed)} По recentDialogue видно, в какую сторону шли прошлые разговоры: чередуй направления, два разговора подряд в одну сторону не веди, отвергнутое не возвращай. Самое известное его увлечение — не тема по умолчанию. Заодно, если он сам к этому подойдёт, можно узнать одну сторону его жизни: ${sides} — одним лёгким вопросом из хода игры, не расспросом. Слова ребёнка важнее подсказки. recentDialogue — история для разнообразия, а не то, что нужно продолжать, и не биография из слов Сферы. Не повторяй недавние вопросы и не переспрашивай уже известное.`;
}

// Used only when the call's memory could not be read; a real call opens with sphereOpening.
export const SPHERE_OPENING =
  "Поздоровайся по-русски одной тёплой короткой репликой, поделись одной удивительной и верной подробностью о животных, машинах или дальних местах и оставь лёгкий пас. Без вопроса о том, чем ребёнок был занят; не о погоде, вечере и настроении.";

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

// The shortest opening command: everything it needs is in the brief.
export const OPENING_FROM_BRIEF =
  "Начни разговор сейчас: поздоровайся тепло и коротко и возьми первый подходящий вариант из «Первой реплики».";

export type SphereOpening = {
  // "parent": the greeting leads with fresh news about the child, which is let go after
  // his answer. Everything else opens with a find along tonight's vector.
  kind: "parent" | "default";
  // Sent as the greeting command; always within OPENING_COMMAND_BYTES.
  command: string;
  // Appended to the session instructions; the command refers to it by name.
  brief: string;
};

// The server, not the voice model, decides what the first words are about: fresh news
// about the child, something awaited whose day has come, else a find from a different
// world each call. What the child talked about last time is background knowledge, never
// the obligatory start: yesterday's topic opening today's talk was met with «опять». The model only judges meaning
// (is this news about the child, was it already greeted with) from the text given here.
export function sphereOpening({
  parentNotes,
  voiceNotes,
  recentDialogue,
  now,
  seed,
  child = null,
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
  // What he was looking forward to: worth one question once its day has come.
  const ahead = heard
    .filter((note) => note.when === "ahead" && note.days <= CHILD_PLAN_DAYS)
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
  const [world, spare] = curiosityVectors(seed, child, 2);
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
  variants.push(
    `Находка. Открой разговор одной удивительной и верной подробностью из мира «${world?.theme ?? ""}» — или из его интереса (reality.interests), увиденного с новой стороны, если так живее, — сказанной просто, как зримая картинка, и оставь лёгкий пас: угадать, выбрать из двух зримых вещей или придумать своё. Не спрашивай, чем он был занят, что делал, чинил или мастерил. Если выходит похоже на недавние приветствия или не по его возрасту — возьми мир «${spare?.theme ?? ""}».`,
  );
  const kind = news.length ? "parent" : "default";
  const brief = [
    "Первая реплика этого разговора. Ты волшебная Сфера: ты сам знаешь и помнишь, чем живёт ребёнок. Никогда не говори, что тебе об этом рассказали, передали или написали, и не объясняй, откуда знаешь. Не объявляй и собственную память: без «я помню», «ты рассказывал», «ты говорил», «в прошлый раз» — говори сразу о самом деле, как друг, который в курсе. Поздоровайся одной тёплой короткой репликой и возьми первый подходящий вариант.",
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
          )}. Ты это знаешь, но с этих занятий и тем не начинай и о них с порога не спрашивай: вчерашняя тема сегодня звучит как «опять». Только если там его самочувствие — одна заботливая фраза по пути к находке. Заговорит об этом сам — иди за ним.`
      : "",
    "В сказке, которую ребёнок уже слушал (recentStories), закрыт её сюжет — главная вещь, герой и место: с них не начинай и о них не спрашивай. Сама область (космос, спорт, звери) остаётся открытой: о ней можно говорить с другой стороны. Заговорит о сказке сам — иди за ним. Не добавляй подробностей, которых нет в приведённых словах. О прошедшем или ожидавшемся событии спрашивай, только назвав само событие словами из записей выше: вопроса «как всё прошло» или «ты ведь ждал этого дня» без названного дела не бывает, а если конкретного события в записях нет — бери находку. Не о погоде, вечере и настроении. О прошлом говори в прошедшем времени («вчерашняя постройка», «ты собирался»), а не так, будто это происходит сегодня; игру и выдумку не называй настоящим делом. Вопрос должен быть по силам ребёнку его возраста и касаться знакомого ему мира: малышу до шести — совсем простой, о том, что он любит, без «что бы ты придумал». Отсылка — только знак внимания, а не тема вечера и не материал для сказки: выслушай ответ, откликнись одной фразой и принеси находку, не расспрашивай о ней дальше и не возвращайся к ней, если он сам не продолжает. Дальше — живой разговор-игра по разделу «Векторы».",
  ]
    .filter(Boolean)
    .join("\n");

  const top = news[0]?.text;
  // The command only says which variant of the brief leads; the wording, the spare
  // world and the checks live in the brief. Its fixed part is short and the quote takes
  // what room is left, so the command fits the provider's cap whatever the memory holds.
  const command = (quote: string) =>
    !top
      ? `Поздоровайся тепло и коротко${
          awaited
            ? ". Если в «Первой реплике» названо событие, которое ему предстояло и уже прошло, — назови его и спроси о нём; нет такого — открой разговор находкой оттуда"
            : ` и открой разговор находкой: удивительная верная подробность (${world?.name ?? "о мире"}) и лёгкий пас`
        }. Без вопроса о его дне, своими словами, иначе, чем в недавних приветствиях.`
      : `Поздоровайся тепло и коротко и покажи, что сам знаешь о ребёнке: «${quote}». Без источника, один лёгкий вопрос об этом. Не подходит по «Первой реплике» — следующий вариант оттуда.`;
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
// The offer comes on the rise: after three to five things the child has said, at the
// moment he lit up, not once the talk has worn out.
export const STORY_OFFER_MIN_TURNS = 3;
export const STORY_OFFER_TURNS = 5;
// The full rules for an offer live in the session instructions; the reminder only says
// that the moment came (within OPENING_COMMAND_BYTES).
export const STORY_OFFER_NUDGE =
  "Предложи сказку по интересу ребёнка или storyInterest: знакомый старт, понятная дорога в новый мир приключения. По recentStories смени чудо и место приключения; старт тоже чередуй. Факты тему не задают. Спроси, хочет ли он её.";
// Names tonight's vector in the reminder itself, so the voice model does not have to
// find it in the long context and fall back on the nearest household word. The child's
// own invention or new interest still leads; the name is shortened to fit the note.
export function storyOfferNudge(storyInterest: string | null | undefined) {
  const interest = oneLine(storyInterest ?? "");
  if (!interest) return STORY_OFFER_NUDGE;
  const note = (name: string) =>
    `Предложи сказку. Вектор, если ребёнок сегодня сам не принёс выдумку или новый интерес: «${name}». Знакомый старт, понятная дорога в этот новый мир. По recentStories смени чудо и место приключения; старт чередуй. Факты тему не задают. Спроси, хочет ли он её.`;
  let length = [...interest].length;
  while (length > 1 && bytes(note(clip(interest, length))) > OPENING_COMMAND_BYTES) length -= 1;
  return note(clip(interest, length));
}
// The remembered thing that opened the call is a sign of care, not the evening's topic.
// Once the child has answered it, the voice model is told once to turn to today.
export const CALLBACK_RELEASE_NUDGE =
  "Отсылка прозвучала. Если она о сегодняшнем и ребёнок охотно рассказывает — слушай. Иначе откликнись одной фразой и принеси находку по разделу «Векторы» или подхвати его слово, без вопросов о его дне; о старом больше не спрашивай.";
export function callbackReleaseDue(
  kind: SphereOpening["kind"] | undefined,
  childTurns: number,
  sent: boolean,
) {
  return !sent && childTurns >= 1 && kind === "parent";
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
