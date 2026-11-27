import { z } from "zod";

// Browser-safe catalog: what each recorded sound means. Recordings live in sound-assets.ts.
// Every kind here has at least one approved recording; the test suite checks that.
export const SOUND_CATALOG = {
  // Objects and materials
  knock: "стук по дереву, в деревянную дверь",
  knock_metal: "стук или постукивание по металлу, трубе, вентилю, железной стенке",
  knock_glass: "лёгкий стук по стеклу, по иллюминатору, по банке",
  knock_stone: "стук камня о камень",
  door: "скрип двери",
  door_open: "дверь открылась",
  door_close: "дверь закрылась",
  creak: "скрип дерева, половицы, старой петли",
  hatch: "металлическая дверца, люк или крышка открылась либо закрылась",
  key: "ключ повернулся в замке, замок открылся",
  keys: "звякнула связка ключей",
  latch: "щёлкнула защёлка или задвижка",
  click: "щелчок механизма",
  switch: "щёлкнул выключатель, кнопка, рычажок или тумблер",
  chain: "звякнула цепь или цепочка",
  spring: "дзынькнула пружина",
  coins: "звякнули монеты",
  gem: "тонко звякнул камушек, кристалл, стеклянная бусина",
  book: "книгу открыли или закрыли",
  pages: "перелистывание страниц",
  paper: "шуршание бумаги, развернули записку или карту",
  thud: "предмет мягко поставили или положили на стол, полку, пол",
  cloth: "шорох ткани",
  bag: "рюкзак, сумка, карман, ремешок: в них роются или застёгивают",
  glass: "звякнуло стекло: стакан, банка, пузырёк",
  dishes: "звякнула посуда, чашка",
  pot: "звякнула кастрюля или металлическая крышка",
  hammer: "удар молотка",
  tools: "работа инструментом: гаечный ключ, трещотка, отвёртка",
  drop_wood: "деревянная вещь упала на пол",
  drop_metal: "упала железка: болтик, гайка, монетка",
  pebbles: "посыпались или покатились камешки",
  crack: "треск дерева или льда",
  twig: "хруст веточки",
  // Mechanisms
  motor: "загудел, заработал мотор или механизм",
  clock: "тиканье часов",
  whoosh: "что-то пронеслось мимо, взмах, порыв воздуха",
  // Water
  water: "слышимое течение воды, журчание",
  splash: "всплеск",
  drip: "упала капля, булькнуло",
  bubbles: "забулькали пузырьки",
  boil: "закипела вода",
  rain: "зашумел дождь",
  // Movement
  steps: "слышимые шаги",
  steps_wood: "шаги по деревянному полу, доскам, палубе",
  steps_stone: "шаги по камню, плитке",
  steps_sand: "шаги по песку или траве",
  steps_leaves: "шаги по сухим листьям",
  steps_wet: "шаги по лужам или грязи",
  wings: "взмах крыльев",
  // Nature and animals
  wind: "слышимый ветер, шелест листвы",
  fire: "треск огня",
  thunder: "далёкий гром",
  birds: "щебет птиц",
  owl: "ухнула сова",
  purr: "мурлыканье",
  squeak: "пискнул маленький зверёк или существо",
  bark: "гавкнула собака",
  // Ringing and sounding magic
  bell: "колокольчик",
  gong: "мягкий гонг",
  ring: "металл тихо зазвенел, загудел от удара",
  pluck: "тронули струну",
  chime: "явно звучащий волшебный перезвон",
  sparkle: "явно звучащий звон искр или волшебной пыли",
  magic: "предмет явно отозвался волшебным звуком",
} as const;
export type StorySound = keyof typeof SOUND_CATALOG;
export const STORY_SOUNDS = Object.keys(SOUND_CATALOG) as [StorySound, ...StorySound[]];

// One quiet looping surrounding per scene, below effects and far below the voice.
export const AMBIENCE_CATALOG = {
  forest: "дневной лес с птицами",
  night: "тихая ночь со сверчками, под открытым небом",
  stream: "у ручья или речки",
  sea: "берег моря или большого озера с волнами",
  underwater: "под водой",
  wind: "открытое ветреное место: поле, горы, крыша",
  engine: "внутри работающей машины, лодки, поезда, ракеты",
} as const;
export type StoryAmbience = keyof typeof AMBIENCE_CATALOG;
export const STORY_AMBIENCES = Object.keys(AMBIENCE_CATALOG) as [StoryAmbience, ...StoryAmbience[]];
export const ambienceSchema = z.enum(STORY_AMBIENCES);

// A sound score entry: the exact quote it belongs to, how many times the action is
// explicitly repeated, and whether the sound starts with the quote or answers it.
export const MAX_SCENE_CUES = 8;
export const soundAnchorSchema = z.object({
  kind: z.enum(STORY_SOUNDS),
  anchor: z.string().trim().min(4).max(180),
  count: z.number().int().min(1).max(5).optional().catch(undefined),
  when: z.enum(["at", "after"]).optional().catch(undefined),
});
export type SoundAnchor = z.infer<typeof soundAnchorSchema>;

// Stored scenes: an unknown entry from an older or newer catalog is skipped, never fatal.
export const storedSoundCuesSchema = z.array(z.unknown()).transform((items) =>
  items
    .flatMap((item) => {
      const cue = soundAnchorSchema.safeParse(item);
      return cue.success ? [cue.data] : [];
    })
    .slice(0, MAX_SCENE_CUES),
);

// Model output is validated entry by entry: one unsupported sound must not silence the story.
export const extractedSoundsSchema = z.array(z.unknown()).transform((scenes) =>
  scenes.flatMap((entry) => {
    const scene = z
      .object({
        scene: z.number().int().min(0).max(7),
        ambience: ambienceSchema.optional().catch(undefined),
        cues: storedSoundCuesSchema.catch([]),
      })
      .safeParse(entry);
    return scene.success ? [scene.data] : [];
  }),
);

const SOUNDING_MAGIC = new Set<StorySound>(["sparkle", "chime", "magic"]);

// Russian direct speech: a paragraph opening with a dash, with the narrator's remark set
// off by "punctuation + dash". The position is spoken when it falls in a speech part.
function insideSpokenLine(text: string, at: number) {
  const start = text.lastIndexOf("\n", at - 1) + 1;
  const line = text.slice(start, text.indexOf("\n", at) < 0 ? undefined : text.indexOf("\n", at));
  if (!/^\s*[—–-]\s/u.test(line)) return false;
  let spoken = true;
  for (const mark of line.matchAll(/[,.!?…]\s[—–]\s/gu)) {
    if (at - start < mark.index + 1) break;
    spoken = !spoken;
  }
  return spoken;
}

function quotedInScene(text: string, anchor: string) {
  if (text.includes(anchor)) return anchor;
  const words = anchor.match(/[\p{L}\p{N}]+/gu);
  if (!words || words.length < 2) return null;
  const pattern = words
    .map((word) => word.replace(/[её]/giu, "[её]"))
    .join("[^\\p{L}\\p{N}.!?…]+");
  return new RegExp(`(?<![\\p{L}\\p{N}])${pattern}(?![\\p{L}\\p{N}])`, "iu").exec(text)?.[0] ?? null;
}

export function groundedSoundAnchors(text: string, anchors: SoundAnchor[]) {
  const found: SoundAnchor[] = [];
  for (const proposed of anchors) {
    // The prose stays untouched: a quote that differs only in case, ё, quotes, dashes or
    // spacing is replaced by the exact words of the scene, anything else is dropped.
    const quote = quotedInScene(text, proposed.anchor);
    if (!quote) continue;
    const at = text.indexOf(quote);
    if (insideSpokenLine(text, at)) continue; // What a hero says is not what happens.
    const stated = /\d|дважды|трижды|четырежды|\sраза?(?![\p{L}])/iu.test(
      text.slice(Math.max(0, text.lastIndexOf(".", at) + 1), at + quote.length),
    );
    const { count: _count, ...single } = proposed;
    // A repeat count is kept only where the sentence itself states a number of times.
    const cue = { ...(stated ? proposed : single), anchor: quote };
    if (found.some((entry) => entry.anchor === cue.anchor)) continue;
    const sentence = text.slice(Math.max(0, text.lastIndexOf(".", at) + 1), at + cue.anchor.length);
    if (SOUNDING_MAGIC.has(cue.kind)) {
      // A visible glow is not a sound. Require audible evidence in the anchor
      // itself so a nearby unrelated noise cannot turn silent magic into chimes.
      if (
        !/(?:звен|звон|звяк|дзинь|динь|зазвуч|звучал|послыш|раздался звук|запел|загуд|гудел)/iu.test(
          cue.anchor,
        ) ||
        /(?:беззвуч|бесшум)/iu.test(sentence)
      )
        continue;
    }
    if (
      /(?:\b|\s)(?:не|никогда)\s+[^.!?]{0,35}(?:звуч|слыш|щёлк|щелк|звен|скрип|шелест|плес|шаг|ух|трещ|мурл)/iu.test(
        sentence,
      ) ||
      // Newer kinds only reject a directly negated verb: "не удержался и постучал" sounds.
      /(?:^|\s)не\s+(?:по|за)?(?:стуч|стукн|булька|гуд|звяк|скрипе)/iu.test(sentence)
    )
      continue;
    found.push(cue);
    if (found.length === MAX_SCENE_CUES) break;
  }
  return found;
}
