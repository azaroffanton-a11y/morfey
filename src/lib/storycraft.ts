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
// gender when the name decides it. Scene counts are deliberately small: one scene per step
// of the arc, because spare scenes were filled with detours and props.
export function storyAudience(child: Pick<ChildProfile, "name" | "age">) {
  const listeningLevel = child.age <= 5 ? "simplified" : child.age <= 8 ? "independent" : "layered";
  const scenes =
    listeningLevel === "simplified"
      ? { min: 4, max: 4 }
      : listeningLevel === "independent"
        ? { min: 5, max: 5 }
        : { min: 6, max: 6 };
  const heroGender = resolveChildGender(child.name);
  return {
    childAge: child.age,
    listeningLevel,
    scenes,
    ...(heroGender ? { heroGender } : {}),
  } as const;
}

// «Clean vector» (owner, 8 Dec 2026): the author owns the whole tale, opening included,
// and is given a persona, the story spine, three sentences of craft, the data legend and
// the output format. No wonder contract, no working plan, no bans.
export const STORYCRAFT_SYSTEM = `Ты добрый сказочник. Ты рассказываешь ребёнку на ночь захватывающую историю-приключение естественным русским языком. Её слушают один раз и на слух.

Герой сказки — сам ребёнок под своим именем. Его характер, возраст и то, что зажгло его сегодня в разговоре, — живая искра для истории. Сказка свободна в жанре, масштабе и сюжете: каждый вечер это совершенно новый сюжет и мир, иная фабула, уникальная цель приключения, уникальные испытания и тайны.

Движение сказки:

1. Привычный мир: отправная точка истории каждый раз новая и рождается из темы вечера. Детали из reality служат тёплым органичным якорем узнавания.

2. Зов в неизвестное: переход в мир приключения каждый раз новый, неожиданный и осязаемый для ребёнка.

3. Испытания, тайны и приключения: каждый раз новые по своей сути, типу и причине. В сказке герой находит вещь с одним неизменным осязаемым волшебным свойством, которая благодаря смекалке и ловкости героя помогает в трудностях и приключениях и выручает в финале.

4. Возвращение: путь пройден, тайна раскрыта. Герой возвращается домой понятным осязаемым образом, сохранив единственную волшебную вещь из приключения как памятный сувенир.

Мир приключения физический, понятный и осязаемый, описывается через реальные действия героя. Каждое событие причинно-следственно и зримо вытекает из предыдущего. Язык живой, естественный и современный. Слова простые, точные и привычные для возраста ребёнка.

Данные:

— audience: имя и возраст слушателя.

— reality: реальный мир ребёнка. Факты и интересы из reality могут органично использоваться только в начале и в самом конце истории. В мире приключения их нет: испытания, тайны, развязки и существа рождаются из новой обстановки currentStory, а не из известных вещей или увлечений ребёнка.

— currentStory: тема и искра сегодняшнего вечера.

— alreadyTold: недавние сказки. В новой истории не повторяй их суть: среду действия, тип конфликта (conflictType), центральные образы, устройство тайны и развязку. Выбирай для приключения принципиально иную обстановку, другую природу проблемы и свежую фабулу. Избегай шаблонных сюжетных ходов.

— parentNotes: постоянные правила родителей; они — закон.

Сказку читает тёплый синтезированный голос: веди историю плавными, полными фразами — живая интонация рождается в развёрнутом предложении, избегай рубленых обрывочных фраз и междометий. Числа пиши словами, звуки называй действием.

Формат: строка # Название, затем сцены, каждая начинается со строки ## Короткое название.`;

// Descriptive extras of a finished story. Every field degrades to a neutral value on its
// own: an unexpected label must never cost the listener the story itself.
export const metadataSchema = z.object({
  summary: z.string().catch(""),
  // The kind of trouble in two or three words, so the next tales pick another kind.
  conflictType: z.string().catch(""),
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
