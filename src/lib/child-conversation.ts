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

// Worlds of adventure outside a child's own interests. Tonight's talk starts from an
// interest the child already has; one of these worlds is the second branch of every fork
// (`contrastVector`), so it never has to be invented from nothing or from his household.
// Each is a place where something happens, not a lesson, suits a span of ages and is open
// to every child of that age. `theme` names the world, `world` is the same in the genitive.
// Curated concept vocabulary, not substring stems or an open-ended semantic model.
// Explicit word/phrase forms match at token boundaries; unknown phrases remain unknown.
const INTEREST_DOMAINS = {
  ocean: "море|моря|морем|морской|морские|морских|морские обитатели|океан|океана|океане|рыба|рыбы|рыб|рыбами|рыбалка|рыбалкой|рыболовство|дайвинг|дайвингом|киты|китов|дельфины|дельфинов|акулы|акул|батискаф|подводный мир|корабли|кораблей|парусники|парусных".split("|"),
  rail: "поезд|поезда|поездов|поездами|поездах|железная дорога|железные дороги|железной дороги|железнодорожный|железнодорожные|локомотив|локомотивы|локомотивов|паровоз|паровозы|паровозов|паровозами|паровозе|паровозах|экспресс|электрички".split("|"),
  astronomy: "космос|космоса|космосом|космический|космические|космических|астрономия|астрономией|звезды|звезд|звездами|планеты|планет|планетами|ракеты|ракет|ракетами|телескоп|телескопы|марс|сатурн|невесомость".split("|"),
  geology: "геология|геологией|вулканы|вулканов|вулканами|гейзеры|гейзеров|минералы|минералов|самоцветы|самоцветов|кристаллы|кристаллов|пещеры|пещер|пещерами|камни|камней".split("|"),
  wildlife: "животные|животных|животными|звери|зверей|зверями|зоология|зоологией|птицы|птиц|собаки|собак|собаками|кошки|кошек|слоны|слонов|львы|львов|вороны|ворон|осьминоги|осьминогов".split("|"),
  forest: "лес|леса|лесом|лесные|лесных|деревья|деревьев|деревьями|ботаника|ботаникой|растения|растений".split("|"),
  rivers: "река|реки|рек|рекой|речной|речные|водопад|водопады|водопадов|ручьи|ручьев|рафтинг|рафтингом|плоты|плотов".split("|"),
  polar: "арктика|арктики|арктике|антарктида|антарктиды|антарктике|полярный|полярные|полярных|ледокол|ледоколы|ледоколов|северное сияние|северного сияния|север|севера".split("|"),
  aviation: "авиация|авиации|авиацией|самолет|самолеты|самолетов|самолетами|дирижабль|дирижабли|дирижаблей|гидроплан|гидропланы|воздушные шары|воздушных шаров".split("|"),
  machines: "техника|техникой|машины|машин|машинами|механизмы|механизмов|механизмами|роботы|роботов|роботами|экскаватор|экскаваторы|краны|кранов|изобретения|изобретений".split("|"),
  archaeology: "археология|археологией|раскопки|раскопок|раскопками|пирамиды|пирамид|древние города|древних городов|древний египет".split("|"),
  paleontology: "динозавр|динозавры|динозавров|динозаврами|палеонтология|палеонтологией|ископаемые|ископаемых|тираннозавр|тираннозавры".split("|"),
  navigation: "следопыты|следопытов|следопытами|ориентирование|ориентированием|компас|компасы|компасом|поход|походы|походов|походами".split("|"),
  desert: "пустыня|пустыни|пустынь|пустыней|барханы|барханов|караваны|караванов|оазисы|оазисов".split("|"),
  jungle: "джунгли|джунглей|джунглях|тропики|тропиков|тропические леса|тропических лесов|лианы|лиан".split("|"),
  mountains: "горы|гор|горами|горный|горные|горных|альпинизм|альпинизмом|эверест|спасатели|спасателей".split("|"),
  weather: "погода|погоды|погодой|метеорология|метеорологией|грозы|гроз|молнии|молний|ураганы|ураганов|торнадо|облака|облаков|радуга|радуги".split("|"),
  architecture: "замок|замки|замков|замками|крепость|крепости|крепостей|башня|башни|башен|архитектура|архитектурой".split("|"),
  investigation: "расследование|расследования|расследований|детектив|детективы|детективов|улики|улик|шифры|шифров|шифровки|шифровок|головоломки|головоломок".split("|"),
  expeditions: "экспедиция|экспедиции|экспедиций|путешествия|путешествий|путешествиями|кругосветное путешествие|кругосветные путешествия".split("|"),
} as const;
type InterestDomain = keyof typeof INTEREST_DOMAINS;

type CuriosityVector = {
  id: string;
  domain: InterestDomain;
  tags: readonly string[];
  from: number;
  to: number;
  name: string;
  theme: string;
  world: string;
};
const OLDEST = 99;
const vectors: CuriosityVector[] = [
  // Up to six: a world one can touch and point at.
  { id: "animal-homes", domain: "wildlife", tags: ["норы", "звериные тропы"], from: 0, to: 5, name: "норы и тропы зверей", theme: "лесные норы и тайные звериные тропы: кто куда спешит ночью", world: "лесных нор и тайных звериных троп" },
  { id: "big-machines", domain: "machines", tags: ["пожарные машины", "подъемные краны"], from: 0, to: 6, name: "большие машины", theme: "большие машины за работой: экскаватор, подъёмный кран, пожарная машина", world: "подъёмных кранов, экскаваторов и пожарных машин" },
  { id: "fog-train", domain: "rail", tags: ["поезд сквозь туман"], from: 0, to: 6, name: "поезд сквозь туман", theme: "поезд, который идёт сквозь туман, тоннели и высокие мосты", world: "поезда, идущего сквозь туман и тоннели" },
  { id: "lighthouse", domain: "ocean", tags: ["маяк", "маяки", "маяков"], from: 0, to: 6, name: "маяк и ночное море", theme: "маяк над ночным морем и корабли, которым он светит", world: "маяка над ночным морем" },
  { id: "giant-trees", domain: "forest", tags: ["дупла", "гнезда"], from: 0, to: 6, name: "деревья-великаны", theme: "деревья-великаны с дуплами, гнёздами и подвесными мостами", world: "деревьев-великанов и подвесных мостов" },
  { id: "water-ice", domain: "rivers", tags: ["кораблики", "льдины"], from: 0, to: 5, name: "ручьи и льдины", theme: "весенние ручьи, льдины и кораблики, уплывающие к большой реке", world: "весенних ручьёв, льдин и корабликов" },
  { id: "sea-shore", domain: "ocean", tags: ["крабы", "ракушки"], from: 0, to: 6, name: "морской берег", theme: "морской берег: киты, крабы, ракушки и гроты в скалах", world: "морского берега с китами, крабами и гротами" },
  { id: "sky-lights", domain: "aviation", tags: ["луна", "радуга", "облака"], from: 0, to: 6, name: "небо над головой", theme: "небо: воздушные шары, облака, радуга, луна и звёзды", world: "воздушных шаров, облаков и радуги" },
  { id: "snow-north", domain: "polar", tags: ["олени", "упряжки"], from: 0, to: 6, name: "снежный север", theme: "снежный север: олени, собачьи упряжки и высокие сугробы", world: "снежного севера с оленями и упряжками" },
  { id: "baby-animals", domain: "wildlife", tags: ["звериные малыши"], from: 0, to: 5, name: "звериные малыши", theme: "звериные малыши и их первый большой поход", world: "звериных малышей и их первого похода" },
  // Six and older: far places, the elements, rare craft and old secrets.
  { id: "deep-sea", domain: "ocean", tags: ["глубины океана", "подводное плавание"], from: 6, to: OLDEST, name: "глубины океана", theme: "глубины океана: батискаф, светящиеся рыбы, затонувшие корабли", world: "океанских глубин и затонувших кораблей" },
  { id: "polar", domain: "polar", tags: ["полярная ночь"], from: 6, to: OLDEST, name: "ледокол и полярная ночь", theme: "полярные льды: ледокол, полярная ночь и северное сияние", world: "ледоколов, полярных льдов и северного сияния" },
  { id: "elements", domain: "geology", tags: ["горячие источники"], from: 6, to: OLDEST, name: "вулканы и гейзеры", theme: "вулканы, гейзеры и горячие источники на краю земли", world: "вулканов, гейзеров и горячих источников" },
  { id: "sailing", domain: "ocean", tags: ["парусный спорт", "парусник", "парусники"], from: 6, to: OLDEST, name: "парусник по звёздам", theme: "старинный парусник, который идёт через океан по звёздам", world: "старинных парусников и пути по звёздам" },
  { id: "observatory", domain: "astronomy", tags: ["обсерватория", "обсерватории"], from: 6, to: OLDEST, name: "обсерватория над облаками", theme: "горная обсерватория над облаками и огромный телескоп", world: "горной обсерватории над облаками" },
  { id: "caves", domain: "geology", tags: ["спелеология", "спелеологией"], from: 6, to: OLDEST, name: "пещеры и кристаллы", theme: "пещеры с огромными кристаллами и подземными озёрами", world: "пещер с кристаллами и подземными озёрами" },
  { id: "lost-cities", domain: "archaeology", tags: ["затерянные города"], from: 6, to: OLDEST, name: "затерянные города", theme: "затерянные города в джунглях и пирамиды с потайными ходами", world: "затерянных городов в джунглях" },
  { id: "rare-craft", domain: "aviation", tags: ["вездеход", "вездеходы"], from: 6, to: 10, name: "дирижабли и гидропланы", theme: "необычные аппараты: дирижабль, гидроплан, вездеход", world: "дирижаблей, гидропланов и вездеходов" },
  { id: "space", domain: "astronomy", tags: ["марсоход", "марсоходы"], from: 6, to: OLDEST, name: "космос вблизи", theme: "космос вблизи: станция в невесомости, марсоходы, кольца Сатурна", world: "космических станций, марсоходов и колец Сатурна" },
  { id: "ancient-finds", domain: "paleontology", tags: ["янтарь"], from: 5, to: 10, name: "динозавры и раскопки", theme: "динозавры и раскопки: кости, следы в камне, янтарь", world: "динозавров и древних раскопок" },
  { id: "trails", domain: "navigation", tags: ["следы зверей"], from: 6, to: OLDEST, name: "следы и тайные знаки", theme: "следопыты: тайные знаки, следы зверей, путь по компасу", world: "следопытов, тайных знаков и компаса" },
  { id: "treasures", domain: "geology", tags: ["клады", "кладов", "метеориты", "метеоритов"], from: 6, to: 10, name: "клады и метеориты", theme: "клады, самоцветы и упавшие метеориты", world: "кладов, самоцветов и упавших метеоритов" },
  { id: "mountain-express", domain: "rail", tags: ["ночной экспресс"], from: 6, to: OLDEST, name: "ночной экспресс", theme: "ночной экспресс, который идёт через горный перевал", world: "ночного экспресса через горный перевал" },
  { id: "desert", domain: "desert", tags: ["песчаные бури"], from: 6, to: OLDEST, name: "пустыня и караваны", theme: "пустыня: караваны, барханы, оазисы и песчаные бури", world: "пустынь, караванов и оазисов" },
  { id: "jungle", domain: "jungle", tags: ["висячие мосты"], from: 6, to: OLDEST, name: "джунгли", theme: "джунгли: лианы, висячие мосты и река с порогами", world: "джунглей, лиан и висячих мостов" },
  { id: "working-animals", domain: "mountains", tags: ["собаки-спасатели", "собаки следопыты"], from: 6, to: 10, name: "горные спасатели", theme: "горные спасатели и их собаки, которые находят путь в метель", world: "горных спасателей и собак-следопытов" },
  { id: "storms", domain: "weather", tags: ["охотники за ураганами"], from: 7, to: OLDEST, name: "грозы и ураганы", theme: "грозы, молнии и охотники за ураганами", world: "гроз, молний и охотников за ураганами" },
  { id: "castles", domain: "architecture", tags: ["подземные ходы"], from: 6, to: OLDEST, name: "замки и подземные ходы", theme: "старинные замки, башни и подземные ходы", world: "старинных замков и подземных ходов" },
  { id: "wild-rivers", domain: "rivers", tags: ["пороги"], from: 6, to: OLDEST, name: "горные реки", theme: "горные реки: пороги, водопады и плот", world: "горных рек, порогов и водопадов" },
  { id: "savanna", domain: "wildlife", tags: ["саванна", "саванны", "сафари"], from: 5, to: 10, name: "саванна", theme: "саванна: слоны, львы и великое кочевье зверей", world: "саванны со слонами, львами и великим кочевьем" },
  // Nine and older: the edge of the known and honest riddles.
  { id: "orbit", domain: "astronomy", tags: ["орбитальная станция"], from: 9, to: OLDEST, name: "орбитальная станция", theme: "орбитальная станция на границе тени Земли", world: "орбитальной станции на границе тени Земли" },
  { id: "expeditions", domain: "expeditions", tags: ["великие экспедиции"], from: 9, to: OLDEST, name: "великие экспедиции", theme: "великие экспедиции: полюса, Эверест, кругосветные плавания", world: "экспедиций к полюсам и на Эверест" },
  { id: "investigation", domain: "investigation", tags: ["отпечатки"], from: 9, to: OLDEST, name: "настоящие расследования", theme: "настоящие расследования: отпечатки, шифровки, улики", world: "настоящих расследований, улик и шифровок" },
  { id: "submarine", domain: "ocean", tags: ["подводная лодка", "подводные лодки", "субмарина"], from: 9, to: OLDEST, name: "подводная лодка подо льдом", theme: "подводная лодка, которая идёт под арктическим льдом", world: "подводной лодки под арктическим льдом" },
  { id: "underground-rivers", domain: "rivers", tags: ["подземные реки"], from: 9, to: OLDEST, name: "подземные реки", theme: "подземные реки и залы под древними замками", world: "подземных рек под древними замками" },
  { id: "animal-minds", domain: "wildlife", tags: ["дельфины", "дельфинов"], from: 8, to: OLDEST, name: "умные звери", theme: "умные звери: вороны, осьминоги, дельфины и их хитрости", world: "дельфинов, осьминогов и их хитростей" },
  { id: "ancient-makers", domain: "machines", tags: ["древние мастера"], from: 9, to: OLDEST, name: "механизмы древних", theme: "древние мастера и их загадочные механизмы", world: "древних мастеров и их загадочных механизмов" },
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

// A repeatable shuffle: the same seed always gives the same order.
function shuffled<T>(items: T[], seed: number) {
  const order = [...items];
  let state = seed >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
  for (let index = order.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    const held = order[index] as T;
    order[index] = order[other] as T;
    order[other] = held;
  }
  return order;
}

function conceptText(text: string) {
  return (text.normalize("NFKC").toLowerCase().replace(/ё/gu, "е").match(/[\p{L}\p{N}]+/gu) ?? []).join(" ");
}

function namesConcept(text: string, aliases: readonly string[]) {
  return aliases.some((alias) => ` ${text} `.includes(` ${conceptText(alias)} `));
}

// Domains let "рыбы" exclude an ocean world and "поезда" exclude an express,
// without confusing incidental letters with concepts. Tags add world-specific aliases.
export function contrastInterestDomains(interests: string[]): InterestDomain[] {
  const texts = interests.map(conceptText);
  return (Object.keys(INTEREST_DOMAINS) as InterestDomain[]).filter((domain) =>
    texts.some((text) => namesConcept(text, INTEREST_DOMAINS[domain]) ||
      vectors.some((vector) => vector.domain === domain && namesConcept(text, vector.tags))),
  );
}

// The world of tonight's second branch. `turn` only grows (a new day, a tale told), and
// the suited worlds are walked in a shuffled order that is reshuffled once all of them
// were named: a random run with no repeats, with no state to store. Worlds the child's
// saved interests already cover are left out, so the branch is a contrast to them.
export function contrastVector(child: TalkChild | null, turn: number, interests: string[] = []) {
  const suited = vectors.filter(
    (vector) => !child || (child.age >= vector.from && child.age <= vector.to),
  );
  const aged = suited.length ? suited : vectors;
  const covered = new Set(contrastInterestDomains(interests));
  const fresh = aged.filter((vector) => !covered.has(vector.domain));
  // Never restore covered worlds just because fewer than six choices remain.
  // If every eligible domain is covered, contrast is impossible within this catalog:
  // retain the age-suited pool rather than inventing a new world or throwing.
  const pool = fresh.length ? fresh : aged;
  const step = Math.max(0, Math.floor(Number.isFinite(turn) ? turn : 0));
  const round = Math.floor(step / pool.length);
  const order = (index: number) => shuffled(pool, seedNumber(`${child?.name ?? ""}:${index}`));
  // The last worlds of a round keep their shuffled place; the ones that closed the round
  // before are moved back, so a world does not return right after the reshuffle.
  const kept = Math.min(3, Math.floor(pool.length / 4));
  const current = order(round);
  const closing = round > 0 && kept > 0 ? order(round - 1).slice(-kept) : [];
  const head = current.slice(0, current.length - kept);
  const walk = [
    ...head.filter((vector) => !closing.includes(vector)),
    ...head.filter((vector) => closing.includes(vector)),
    ...current.slice(current.length - kept),
  ];
  return walk[step % pool.length] ?? pool[0]!;
}

export function conversationDirection(seed: string, child: TalkChild | null = null) {
  const worlds = curiosityVectors(seed, child)
    .map((vector) => vector.theme)
    .join("; ");
  return `Сегодня легко начать с storyInterest. Рядом есть и другие темы, если захочется: ${worlds}. recentDialogue и recentStories — прошлые вечера и сказки, чтобы не повторяться.`;
}

// Used only when the call's memory could not be read; a real call opens with sphereOpening.
// The opening hook; its second branch is named by tonight's contrast world.
const openingHook = (world: string) =>
  `поделись достоверным удивительным фактом и дай выбор из двух направлений: первое открывает действие приключения по теме этого факта, второе — действие приключения в мире ${world}.`;
// The world named when a call has none of its own: any age can picture it.
const SPARE_WORLD = "маяка над ночным морем";
export const SPHERE_OPENING = `Поздоровайся, ${openingHook(SPARE_WORLD)}`;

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
  contrast,
  spokenHistory,
}: {
  // Tonight's theme, named in the opening itself so the voice does not pick another.
  interest?: string | null;
  // Tonight's contrast world in the genitive: the second branch of the opening fork.
  contrast?: string | null;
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
    ? `начни разговор с темы ${theme}: ${openingHook(contrast?.trim() || SPARE_WORLD)}`
    : openingHook(contrast?.trim() || SPARE_WORLD);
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
