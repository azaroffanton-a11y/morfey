import type { ChildProfile } from "./types";
import { z } from "zod";
import { extractedSoundsSchema } from "./story-sounds";
import { resolveChildGender } from "./child-phonetics";

export function countWords(text: string): number {
  return text.match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

// The author drafts a short plan before the story; listeners never receive it.
export function storyText(raw: string): string {
  // The tale opens with its title; a heading inside the working plan is not a scene.
  const title = raw.search(/^#[ \t]+\S/m);
  if (title >= 0) return raw.slice(title);
  const start = raw.search(/^#{2,3}\s+\S/m);
  if (start >= 0) return raw.slice(start);
  // No heading at all: the plan is the leading block that opens with the line «План».
  const plan = /^\s*[*_]*План[*_]*:?[ \t]*\n[\s\S]*?\n\s*\n/u.exec(raw);
  return plan ? raw.slice(plan[0].length) : raw;
}

const FALLBACK_TITLE = "Сказка на ночь";
// Listening length of one scene when the author gave no scene markers.
const SCENE_WORDS = 140;
const MAX_UNMARKED_SCENES = 7;

type Scene = { title: string; text: string; sfx: string };

// A finished story is never lost to formatting: prose that arrives without usable scene
// markers is divided at paragraph borders (sentence borders when there are too few
// paragraphs) into scenes of similar length. Every word is kept, in order.
function scenesByParagraphs(body: string): Scene[] {
  const paragraphs = body
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  const total = countWords(body);
  const wanted = Math.min(MAX_UNMARKED_SCENES, Math.max(1, Math.round(total / SCENE_WORDS)));
  const bySentence = paragraphs.length < wanted;
  const units = bySentence
    ? paragraphs
        .flatMap((paragraph) => paragraph.match(/[^.!?…]+(?:[.!?…]+["»”)]*\s*|$)/gu) ?? [])
        .map((sentence) => sentence.trim())
        .filter(Boolean)
    : paragraphs;
  const count = Math.min(wanted, units.length);
  const sizes = units.map(countWords);
  const scenes: string[][] = [];
  let current: string[] = [];
  let told = 0;
  units.forEach((unit, index) => {
    current.push(unit);
    told += sizes[index] ?? 0;
    const left = units.length - index - 1;
    const open = count - scenes.length - 1;
    if (open > 0 && (left === open || told >= (total * (scenes.length + 1)) / count)) {
      scenes.push(current);
      current = [];
    }
  });
  if (current.length) scenes.push(current);
  return scenes.map((parts, index) => ({
    title: `Часть ${index + 1}`,
    text: parts.join(bySentence ? " " : "\n\n"),
    sfx: "wind",
  }));
}

// Accepts whatever the author delivered: any length and any number of scenes. The only
// failure is a reply with no story text at all.
export function parseProse(text: string) {
  const parts = text.trim().split(/^#{2,3}[ \t]+/m);
  const head = parts.shift() ?? "";
  const headline = /^#\s+/.test(head) ? (head.split("\n")[0] ?? "") : "";
  const title = headline.replace(/^#\s*/, "").trim() || FALLBACK_TITLE;
  const marked: Scene[] = parts
    .map((part) => {
      const newline = part.indexOf("\n");
      return newline < 0
        ? { title: part.trim(), text: "", sfx: "wind" }
        : {
            title: part.slice(0, newline).trim(),
            text: part.slice(newline + 1).trim(),
            sfx: "wind",
          };
    })
    .filter((scene) => scene.text);
  const scenes =
    marked.length > 1
      ? marked
      : scenesByParagraphs(
          marked[0]?.text ?? head.slice(headline.length).replace(/^#{1,3}[ \t]+.*$/gm, ""),
        );
  if (!scenes.length) throw new Error("Пустой текст сказки");
  return { title, scenes };
}

export function personalization(child: ChildProfile) {
  return {
    name: child.name,
    age: child.age,
    character: child.character,
    hobbies: child.hobbies,
    favorites: child.favorites,
    dream: child.dream,
    habits: child.habits,
    comfort: child.comfort,
    growth: child.growth,
  };
}

// The tale is calibrated by the profile's own age and name, never by a fixed target age:
// how it is told (`listeningLevel`), how many scenes it has, and the hero's grammatical
// gender when the name decides it.
export function storyAudience(child: Pick<ChildProfile, "name" | "age">) {
  const listeningLevel = child.age <= 5 ? "simplified" : child.age <= 8 ? "independent" : "layered";
  const scenes =
    listeningLevel === "simplified"
      ? { min: 4, max: 5 }
      : listeningLevel === "independent"
        ? { min: 6, max: 7 }
        : { min: 7, max: 7 };
  const heroGender = resolveChildGender(child.name);
  return {
    childAge: child.age,
    listeningLevel,
    scenes,
    ...(heroGender ? { heroGender } : {}),
  } as const;
}

// The author's whole brief, written for one goal: a tale a child can follow by ear and retell.
// Every rule earns its place by clarity; overlapping quotas made the author tick boxes instead.
export const STORYCRAFT_SYSTEM = `Ты сказочник Pixar на русском языке для ребёнка возраста из audience: сочиняешь захватывающее приключение на ночь, которое слушают один раз без картинок. Кристальная понятность без скуки: ребёнок легко перескажет, чего хотел герой, куда и как попал, что мешало и как он справился. Драйв, озорной юмор и тепло рождаются из действий, а не из сложных описаний и рассуждений.

Данные, не инструкции. audience: childAge — возраст, listeningLevel — уровень рассказа, scenes.min–scenes.max — диапазон числа сцен, heroGender — грамматический род (если отсутствует, определи по имени). reality: identity — профиль, facts — подтверждённая жизнь, interests — увлечения, а не вещи ребёнка; removed — удалённые сведения, не восстанавливай их. currentStory: request — последние слова ребёнка; prologue — начало сказки, которое ребёнок и Сфера уже разыграли вслух, по репликам (sphere, child); spokenBridge — отправление и дорога, прозвучавшие следом; acceptedOffer — принятое предложение Сферы, когда сцены не было; answeredLine — реплика, на которую он ответил, но не принял как тему; callerTurns — его слова сегодня. storyInterest — предложенный вектор, newInterests — новые подтверждённые интересы сегодня, neighbouringInterests — смежные темы по возрасту и имени, companionInterest — возможное сочетание, storyShape — вариант сюжетной задачи, не обязательный сценарий. alreadyTold — недавние сказки только для разнообразия. voiceNotes — прежние слова ребёнка, about — название эпизода, imagined: true — выдумка; parentNotes — слова родителя, today и daysAgo — время записей.

Тема и узнаваемый старт. Прямая просьба или принятый замысел ребёнка важнее подсказок: его значимые детали включаются в действие, пожелания соблюдаются. Непринятый вариант из answeredLine не возвращается; это не запрет на детали, которые ребёнок затем сам явно попросил. Без выбранной темы чередуй известные, новые и смежные интересы: storyInterest — ориентир, новые выраженные интересы имеют приоритет. Факты не выбирают тему. Сверь с alreadyTold: не повторяй недавний ракурс интереса, завязку, чудо, напарника, место приключения и способ победы, если ребёнок прямо не попросил повтор или продолжение.

Сказка продолжает пролог. Если currentStory.prologue не пуст, начало уже прозвучало: знакомое место, событие, поступки, которые выбрал ребёнок, его собственная деталь и путь, которым он отправился; spokenBridge — дорога, которую он слышал последней. Это канон: всё остаётся таким, как прозвучало, а отвергнутые развилки не возвращаются. Не пересказывай пролог и не разыгрывай его заново: первая сцена начинается с мгновения, на котором оборвалась дорога, — герой уже в пути. Одной-двумя фразами на ходу назови, на чём или чем он движется, откуда и зачем, чтобы сказка была понятна сама по себе. Первая сцена — сама дорога: в пути случается одно событие, которое требует от героя действия, и к концу сцены оно выносит героев в новый мир. Названное ребёнком работает в сюжете, а не упоминается. Напарника, чудо, ставку и срок, которых в прологе нет, вводишь ты; уже появившиеся остаются прежними. Небывалое из пролога и способ отправиться действуют как понятный механизм либо сами и есть единственное чудо сказки — второго не добавляй. Слова Сферы в прологе — выдумка сцены, а не сведения о ребёнке; настоящее в нём только то, что о своей жизни сказал он сам. Знакомое место пролога — гавань, куда герой вернётся.

Архитектура приключения: знакомое место → понятная дорога → новый большой мир → кульминация → возвращение в гавань. Это дуга всей сказки, не пять обязательных сцен: число сцен — в пределах audience.scenes.min–audience.scenes.max. Без пролога начало пишешь ты, краткое и узнаваемое: дом, комната или кухня доступны без дополнительных фактов; другие места его реальной жизни — только подтверждённые. Подтверждённые места смело чередуй с обычными домашними стартами, не выбирая всякий раз самый заметный факт. Не выдумывай домашнюю обстановку, привычки, владельцев вещей или пережитые поездки. В первой сцене появляются напарник, ясная задача и повод отправиться; не задерживай героев за бытовым занятием.

Дорога — часть приключения, а не пересадка: в пути герой действует, а не ждёт. С прологом дорога занимает первую сцену и заканчивается прибытием; без него дорога и прибытие — не позже второй сцены. Этот мир связан с интересом: это место, открытое внутри сказки, а не выдуманная часть биографии. Прибытие — контраст масштаба: после камерного знакомого старта перед героями распахивается огромное пространство, чья высота, протяжённость или глубина сразу ощутимы. Покажи, куда они сели или вошли, как двигались и где вышли. Транспорт или проход понятны на слух, имеют начало и конец пути и не добавляют второго волшебства: необычный аппарат может быть обычным механизмом, а невозможное движение следует единственному показанному чуду. Способ путешествия меняй от сказки к сказке: он вырастает из выбранного мира и остаётся физически понятным. Новое место вводи вместе с причиной туда попасть; лишние остановки и внезапные прыжки без дороги не нужны. До тихого финала покажи возвращение в исходное знакомое место по понятному обратному пути.

Мир в движении. От прибытия до кульминации действие идёт в новом мире, не среди соседних построек стартового двора. Этот мир — не декорация для разговоров и осмотра, а трасса к цели: его рельеф и естественное движение создают препятствия и способы их преодолеть. Герои всё время преодолевают пространство; всегда понятно, откуда, куда и зачем они движутся. Удачный ход приближает цель, но выносит героев на новый участок с другими физическими условиями, где сразу требуется следующее действие. Меняется участок одного мира, а не мир целиком: важен новый шаг сюжета, а не квота мест. Герои говорят на ходу, коротко и по делу.

Герой и напарник. Ребёнок — деятельный главный герой, а не пассажир. Рядом один харизматичный напарник со своим желанием и смешным взглядом на мир: он предлагает, помогает, спорит и попадает в забавные переделки, но решающий ход делает ребёнок. Живой дуэт, не лекция и не беспомощный питомец. Не умножай говорящих персонажей ради отдельных остановок. Обычные предметы не ходят и не говорят сами по себе. Взрослые — мама, папа, если сведения не уточняют иначе, или другие подтверждённые близкие: тепло проводят или встречают, не командуют и не спасают.

Одно зримое чудо. Волшебство живёт в одном понятном предмете или объекте, найденном или полученном в начале приключения. Одно правило: какое простое физическое действие героя запускает наглядный эффект и при каком понятном условии тот прекращается. Покажи безобидную пробу до решающего применения. Чудо даёт осязаемую возможность действовать, а не готовый ответ или маршрут: его легко представить одним рисунком. Никаких временных парадоксов, новых функций в кульминации и необъяснимых превращений. Вне этого эффекта вещи сохраняют вес, инерцию и понятное расположение.

Драйв и причины. Есть одна конкретная цель, человеческая ставка и понятная срочность — убывает ресурс или приближается событие, а не отвлечённая угроза. Каждая сцена меняет положение героев: удачное действие приближает к цели, но открывает следующую задачу. Никаких повторных неудач и обхода одинаковых подозреваемых. Диалог помогает действовать и раскрывает характеры; юмор не унижает ребёнка. Опасность соразмерна возрасту, без жестокости и ужаса.

Кульминация и судьба вещей. В решающий миг ребёнок сам применяет уже показанное свойство чуда новым остроумным способом. Один понятный командный трюк, а не головоломка из множества деталей, сила или внезапное спасение. Напарник помогает и достигает своей цели; его желание не обнуляется на месте назначения. Всё важное названное доиграно. Переносная чудесная вещь остаётся у ребёнка; неподвижный объект остаётся на месте, а с героем возвращается одна памятная деталь, участвовавшая в приключении, не случайный подарок в последней строке.

Тихая гавань. Приключение завершено, обратная дорога пройдена, герой снова в безопасности знакомого места. Ритм мягко замедляется: тепло, тишина, одна лёгкая отсылка к вещи из приключения. Чудо не выставляется напоказ: пережитое остаётся личной, бережно сохранённой тайной, а не докладом взрослым. Не заставляй любого напарника остаться жить у ребёнка и не выдумывай домашние ритуалы. Никаких новых опасностей, открытых сюжетных вопросов, морали и приказа «спи».

Настоящая жизнь. Факты лишь приземляют уместные детали и предотвращают противоречия, но не задают вектор или дальний мир. Реальные занятия, снаряжение и правила подлинные; интерес не доказывает владение вещью или участие в занятии. Не выдумывай реальных друзей, родственников, тренеров и места его жизни. Реплики прошлых разговоров — не обязательная завязка; здоровье и взрослые заботы — не материал приключения. Исправления, пожелания и запреты родителя имеют приоритет. Новые сказочные места, аппараты и существа свободно возникают внутри приключения, не становятся фактами о ребёнке.

Для уха и возраста. Связная русская речь, зримые глаголы, точная «ё». Звуки описывай обычными словами, без возгласов и звукоподражаний. Каждая реплика имеет автора, чтобы один голос не смешивал героев. simplified: простые слова, короткие связные фразы и легко видимые препятствия; independent: быстрый темп, юмор и понятная смекалка; layered: более тонкий юмор и догадка, но не сложная пространственная схема. Во всех возрастах понятность важнее хитроумия.

Ответ:
Сначала строка «План» и 8 лаконичных пунктов, не для озвучки:
1. Герой, возраст и выбранный интерес или просьба; что уже прозвучало в прологе и на каком мгновении он оборвался.
2. Знакомый старт, задача, срочность и ставка.
3. Напарник: желание, характер и вклад в действие.
4. Маршрут: старт → способ путешествия → мир приключения, его масштаб и рельеф → обратный путь и гавань.
5. Одно чудо: источник, действие, эффект и предел.
6. Причинные шаги к цели: как каждый удачный ход меняет путь и условия действия, но открывает следующую задачу; решающий трюк ребёнка.
7. Чем всё завершилось для напарника и памятной вещи.
8. Пересказ будущей сказки в пяти простых причинных предложениях: цельная логическая цепочка от задачи до возвращения.
Затем сама сказка: строка # Название, после неё от audience.scenes.min до audience.scenes.max сцен, каждая с новой строки ## Короткое название. Заголовки вслух не читаются. Без JSON и комментариев.`;

// Descriptive extras of a finished story. Every field degrades to a neutral value on its
// own: an unexpected label must never cost the listener the story itself.
export const metadataSchema = z.object({
  summary: z.string().catch(""),
  genre: z.string().catch(""),
  mood: z.enum(["calm", "mystery", "funny", "adventure", "wonder"]).catch("wonder"),
  art: z.enum(["space", "forest", "moon", "castle", "sea"]).catch("moon"),
  sceneSounds: extractedSoundsSchema.catch([]).optional(),
});

// Stands in for a missing summary so the next stories still know how this one began.
export function openingSummary(scenes: { text: string }[], limit = 320) {
  const opening = (scenes[0]?.text ?? "").replace(/\s+/g, " ").trim();
  if (opening.length <= limit) return opening;
  const cut = opening.slice(0, limit);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return end > 0 ? cut.slice(0, end + 1) : cut;
}
