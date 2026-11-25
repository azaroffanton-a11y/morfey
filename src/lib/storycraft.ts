import type { ChildProfile, UniverseState } from "./types";
import { generatedSchema } from "./world-schema";
import { extractedSoundsSchema } from "./story-sounds";

export function countWords(text: string): number {
  return text.match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

export function parseProse(text: string, validateLength = true) {
  const parts = text.trim().split(/^##\s+/m);
  const title = parts.shift()?.replace(/^#\s*/, "").trim();
  const scenes = parts.map((part) => {
    const newline = part.indexOf("\n");
    if (newline < 1) throw new Error("Не распознана сцена");
    return {
      title: part.slice(0, newline).trim(),
      text: part.slice(newline + 1).trim(),
      sfx: "wind",
    };
  });
  const words = countWords(scenes.map((s) => s.text).join("\n"));
  if (
    !title ||
    scenes.length < 6 ||
    scenes.length > 8 ||
    scenes.some((s) => !s.text) ||
    (validateLength && (words < 750 || words > 1250))
  ) {
    throw new Error(`Текст не прошёл проверку объёма: ${words} слов, ${scenes.length} сцен`);
  }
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

export function freshUniverse(world: UniverseState): UniverseState {
  return {
    ...world,
    stories: [],
    characters: [],
    locations: [],
    artifacts: [],
    memory: [],
    lastGeneratedAt: null,
    job: null,
  };
}

export const STORYCRAFT_SYSTEM = `Ты русский детский писатель и внимательный редактор. Пиши увлекательную, ясную сказку на ночь, а не набор красивых случайностей.
Главный приоритет — интересный цельный сюжет с новым горизонтом, не коллаж из анкеты и архива. reality даёт ограничения непротиворечивости: имя, возраст, известные вещи, семья, окружение и образ жизни. Интересы помогают увлечь и расширяться, но не требуют истории строго про любимый предмет. Можно не использовать бытовые факты вовсе; если деталь возникает, согласуй её с реальностью. Не выдумывай домашнего питомца, собственный велосипед вместо известного самоката, нового родственника, поездки и навыки. Явно сказочный пёс, новый волшебный спутник или явно одолженная вещь допустимы без превращения в биографию. Неизвестное не додумывай; родительские изменения и удаления выше старой памяти и выбранной темы. Маленькую указанную трудность затрагивай только уместно через действие, без терапии, ярлыков и оценки ребёнка.
currentStory — выбор из реального разговора, а не новые биографические факты. request и acceptedOffer задают выбранное направление; callerTurns содержат исходные слова, включая отказы сегодня. handoff уже прозвучал: продолжи атмосферу и openingImage в первой сцене без повтора текста, приветствия и новой заставки. При отсутствии currentStory выбери новый интересный горизонт сам. Начало — конкретное действие или удивительная находка, не объяснение волшебства; нейтральный бытовой якорь возможен, но домашняя комната не обязательна. Не копируй примеры и не начинай каждую историю в гараже.
archive — полный канон для непротиворечивости, НЕ список того, что нужно использовать. optionalReturns — лишь необязательные кандидаты, variation и recentFocus показывают недавние сюжетные доминанты для разнообразия. Выбери новый самостоятельный конфликт и пространство, не повторяй механически часовщика, часы, шестерёнки или другую ведущую декорацию последних историй. Не превращай интерес в однообразие. Знакомый ключ, друг или мастерская возвращаются только при причинной сюжетной необходимости или явной просьбе ребёнка; нет квоты, процентов, расписания или обязательных связей. Не выдавай новую встречу за прежнюю, сохраняй свойства старых предметов и незавершённые нити до реального решения. Можно не брать ни одной старой сущности. Океан, север, лес, поезд, библиотека, подземный город и понятные мастерские — примеры широких горизонтов, не закрытый каталог.
Выбери одну понятную цель, небольшую интригу, причинно связанные попытки и развязку через действие ребёнка. Ребёнок — исследователь, не пассажир: замечает, предполагает, безопасно проверяет, видит следствие, иногда ошибается или задаёт смешной буквальный вопрос. Спутник помогает, но не сообщает готовую разгадку. Решающий поворот подготовлен уликами. Магия действует по понятному ограниченному правилу; её можно ощутить: прохладный камень, шерсть, древесина, свет фонаря, звук воды. Не подменяй понятный мир сюрреалистическими «горами из часов», «шестерёнками вместо цветов» и случайными чудесами без смысла. Сенсорные детали поддерживают действия, не перечисляются в каждом абзаце. Ясные предложения по возрасту, живой добрый юмор и диалоги через тире; голоса отличаются намерением и лексикой, не словесными тиками. Без абстрактной бессмыслицы, кальки, страшных угроз, «жили-были» и морализаторства.
Динамика: каждое новое событие меняет ситуацию, открывает неожиданную улику, создаёт препятствие или ведёт к осмысленному решению. Не растягивай ожидание открытия коробки и повторные манипуляции с одним предметом на весь рассказ. Обычно разворачивай приключение в нескольких отличающихся пространствах с причинно обоснованными переходами и изменением масштаба. Если действие камерное, окружающий мир тоже должен действовать: за окном, в соседнем пространстве или через неожиданные последствия. Не делай схему «комната → портал → остров → кровать» обязательной: начинай и заканчивай по-разному. Не поощряй опасные ночные выходы из дома или действия с электричеством без взрослого. Поворот подготовлен уликами, а не взят из ниоткуда.
Карта хранит сказочные территории и самостоятельные волшебные места, не обычную спальню, кухню или коридор. Дом может быть уютным якорем, не островом. Открой или органично посети выразительную сказочную территорию с собственным правилом; комнаты и точки пути внутри неё не нужно превращать в отдельные миры. Связи между территориями возникают только через показанные в тексте маршруты, общую историю или подтверждённое происхождение/применение артефакта, а не потому что сказки написаны подряд. Возвращение через несколько историй возможно, но не обязательно; не создавай искусственную незаконченную загадку в каждом финале.
Цель: 950–1050 слов основного текста без заголовков, 6–8 сцен (обычно 7 по 135–150 слов). Напиши законченный сюжет за один проход без повторов ради объёма. Начало цепляет, середина развивает интригу, ребёнок сам находит решение; последние две сцены постепенно снижают темп и завершают конфликт. Дом или известный близкий могут дать тёплое возвращение, но при неизвестной семье не добавляй родственников. Уют показывай простыми действиями, не словами «теперь он в безопасности». Варьируй начало, масштаб, последний образ и фразы относительно variation; не заканчивай всё кроватью, чаем, звёздами или дыхательными инструкциями.
Перед ответом проверь причинность, понятность ребёнку данного возраста, сохранность канона и спокойный финал. Для КАЖДОГО утверждения о доме, занятиях, вещах, родственниках и навыках найди явный реальный источник: интерес «машинки» не разрешает «машинки, которые он собирал дома», самокат не подтверждает велосипед. Нет источника — убери биографическую конструкцию, оставь наблюдение в самой сказке. Не позволяй ребёнку самостоятельно чинить горячую лампу, электричество или вращающийся механизм: безопасная проверка только на остановленном безопасном предмете с понятным взрослым сопровождением. Финальная проверка языка: весь текст по-русски, без случайных far-far, английских вставок и тяжёлых конструкций. Исправь слабые места внутри этого же ответа. Удали нравоучения даже из речи взрослых: никаких «главное — сначала думай, потом пробуй», «хороший из тебя выйдет инженер», «ты понял важный урок»; замени живой реакцией или шуткой. Не оценивай ребёнка. В последней сцене заверши сюжет без новых планов «завтра проверим» и новых механических идей. Нельзя обещать объективные 10/10.
Последний абзац — самостоятельный эпилог на 20–30 слов в общем объёме. Рассказчик мягко прощается через образ именно этой истории, каждый раз иными словами относительно variation. Без «а кто слушал — молодец», похвалы за послушание, морали, новой загадки, обещания продолжения или требования заснуть. Полная развязка перед эпилогом; последние предложения короткие и естественные для произнесения, без обрыва.
Ответ только художественный текст: первая строка # Название, затем каждая сцена начинается с ## Короткое название. Без JSON, комментариев, плана и оценки.`;

export const metadataSchema = generatedSchema.omit({ scenes: true, title: true }).extend({
  resolvedThreadStoryIds: generatedSchema.shape.returningCharacterIds.optional(),
  sceneSounds: extractedSoundsSchema.catch([]).optional(),
});

// Optional extracted references are suggestions, not authority. Drop unsupported
// suggestions rather than discard valid prose or manufacture a canonical link.
export function groundedStoryMetadata(
  world: UniverseState,
  metadata: ReturnType<typeof metadataSchema.parse>,
  prose: string,
): ReturnType<typeof metadataSchema.parse> {
  const text = prose.toLocaleLowerCase("ru");
  const mentioned = (name: string) =>
    Boolean(name.trim()) && text.includes(name.toLocaleLowerCase("ru"));
  const { existingId, ...newLocation } = metadata.location;
  const location = world.locations.find(
    (entry) => entry.id === existingId && mentioned(entry.name),
  );
  return {
    ...metadata,
    returningCharacterIds: [...new Set(metadata.returningCharacterIds)].filter((id) =>
      world.characters.some((entry) => entry.id === id && mentioned(entry.name)),
    ),
    usedArtifactIds: [...new Set(metadata.usedArtifactIds)].filter((id) =>
      world.artifacts.some((entry) => entry.id === id && mentioned(entry.name)),
    ),
    linkedLocationIds: [...new Set(metadata.linkedLocationIds ?? [])].filter((id) =>
      world.locations.some((entry) => entry.id === id && mentioned(entry.name)),
    ),
    resolvedThreadStoryIds: [...new Set(metadata.resolvedThreadStoryIds ?? [])].filter((id) =>
      world.memory.some((entry) => entry.storyId === id),
    ),
    location: location ? { ...newLocation, existingId: location.id } : newLocation,
    newCharacters: metadata.newCharacters.filter((entry) => mentioned(entry.name)).slice(0, 2),
    newArtifact:
      metadata.newArtifact && mentioned(metadata.newArtifact.name) ? metadata.newArtifact : null,
  };
}

export function validateContinuity(
  world: UniverseState,
  g: {
    returningCharacterIds: string[];
    usedArtifactIds: string[];
    location: { existingId?: string | undefined };
    linkedLocationIds?: string[] | undefined;
    newCharacters: { name: string }[];
    resolvedThreadStoryIds?: string[] | undefined;
  },
  text: string,
) {
  for (const id of g.returningCharacterIds) {
    const c = world.characters.find((c) => c.id === id);
    if (!c || !text.toLocaleLowerCase("ru").includes(c.name.toLocaleLowerCase("ru")))
      throw new Error("Не подтверждён вернувшийся герой");
  }
  if (g.usedArtifactIds.some((id) => !world.artifacts.some((a) => a.id === id)))
    throw new Error("Неизвестный предмет");
  if (g.location.existingId && !world.locations.some((l) => l.id === g.location.existingId))
    throw new Error("Неизвестная локация");
  for (const id of g.linkedLocationIds ?? []) {
    const location = world.locations.find((l) => l.id === id);
    if (!location || !text.toLocaleLowerCase("ru").includes(location.name.toLocaleLowerCase("ru")))
      throw new Error("Не подтверждена связь между мирами");
  }
  if (g.newCharacters.length > 2) throw new Error("Слишком много новых героев");
  if (g.resolvedThreadStoryIds?.some((id) => !world.memory.some((m) => m.storyId === id)))
    throw new Error("Неизвестная сюжетная нить");
}
