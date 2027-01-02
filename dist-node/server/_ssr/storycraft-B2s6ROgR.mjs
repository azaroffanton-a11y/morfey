import { r as __exportAll } from "../_runtime.mjs";
import { a as enumType, c as objectType, u as stringType } from "../_libs/zod.mjs";
import { t as __exportAll$1 } from "./rolldown-runtime-D7D4PA-g.mjs";
import { r as resolveChildGender } from "./child-phonetics-BPz9c5RY.mjs";
import { t as plainMorfeyText } from "./plain-text-B4CsEpkZ.mjs";
import { s as extractedSoundsSchema } from "./story-sounds-BPaynzPz.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/storycraft-B2s6ROgR.js
var storycraft_B2s6ROgR_exports = /* @__PURE__ */ __exportAll({
	a: () => storyAudience,
	i: () => parseProse,
	n: () => metadataSchema,
	o: () => storyText,
	r: () => openingSummary,
	s: () => storycraft_exports,
	t: () => STORYCRAFT_SYSTEM
});
var storycraft_exports = /* @__PURE__ */ __exportAll$1({
	STORYCRAFT_SYSTEM: () => STORYCRAFT_SYSTEM,
	countWords: () => countWords,
	metadataSchema: () => metadataSchema,
	openingSummary: () => openingSummary,
	parseProse: () => parseProse,
	personalization: () => personalization,
	storyAudience: () => storyAudience,
	storyText: () => storyText
});
function countWords(text) {
	return text.match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}
function storyText(raw) {
	raw = plainMorfeyText(raw);
	const title = raw.search(/^#[ \t]+\S/m);
	if (title >= 0) return raw.slice(title);
	const start = raw.search(/^#{2,3}\s+\S/m);
	if (start >= 0) return raw.slice(start);
	const plan = /^\s*[*_]*План[*_]*:?[ \t]*\n[\s\S]*?\n\s*\n/u.exec(raw);
	return plan ? raw.slice(plan[0].length) : raw;
}
var FALLBACK_TITLE = "Сказка на ночь";
var SCENE_WORDS = 140;
var MAX_UNMARKED_SCENES = 7;
function scenesByParagraphs(body) {
	const paragraphs = body.split(/\n\s*\n/).map((paragraph) => paragraph.trim()).filter(Boolean);
	const total = countWords(body);
	const wanted = Math.min(MAX_UNMARKED_SCENES, Math.max(1, Math.round(total / SCENE_WORDS)));
	const bySentence = paragraphs.length < wanted;
	const units = bySentence ? paragraphs.flatMap((paragraph) => paragraph.match(/[^.!?…]+(?:[.!?…]+["»”)]*\s*|$)/gu) ?? []).map((sentence) => sentence.trim()).filter(Boolean) : paragraphs;
	const count = Math.min(wanted, units.length);
	const sizes = units.map(countWords);
	const scenes = [];
	let current = [];
	let told = 0;
	units.forEach((unit, index) => {
		current.push(unit);
		told += sizes[index] ?? 0;
		const left = units.length - index - 1;
		const open = count - scenes.length - 1;
		if (open > 0 && (left === open || told >= total * (scenes.length + 1) / count)) {
			scenes.push(current);
			current = [];
		}
	});
	if (current.length) scenes.push(current);
	return scenes.map((parts, index) => ({
		title: `Часть ${index + 1}`,
		text: parts.join(bySentence ? " " : "\n\n"),
		sfx: "wind"
	}));
}
function parseProse(text) {
	const parts = text.trim().split(/^#{2,3}[ \t]+/m);
	const head = parts.shift() ?? "";
	const headline = /^#\s+/.test(head) ? head.split("\n")[0] ?? "" : "";
	const title = headline.replace(/^#\s*/, "").trim() || FALLBACK_TITLE;
	const marked = parts.map((part) => {
		const newline = part.indexOf("\n");
		return newline < 0 ? {
			title: part.trim(),
			text: "",
			sfx: "wind"
		} : {
			title: part.slice(0, newline).trim(),
			text: part.slice(newline + 1).trim(),
			sfx: "wind"
		};
	}).filter((scene) => scene.text);
	const scenes = marked.length > 1 ? marked : scenesByParagraphs(marked[0]?.text ?? head.slice(headline.length).replace(/^#{1,3}[ \t]+.*$/gm, ""));
	if (!scenes.length) throw new Error("Пустой текст сказки");
	return {
		title,
		scenes
	};
}
function personalization(child) {
	return {
		name: child.name,
		age: child.age,
		character: child.character,
		hobbies: child.hobbies,
		favorites: child.favorites,
		dream: child.dream,
		habits: child.habits,
		comfort: child.comfort,
		growth: child.growth
	};
}
function storyAudience(child) {
	const listeningLevel = child.age <= 5 ? "simplified" : child.age <= 8 ? "independent" : "layered";
	const scenes = listeningLevel === "simplified" ? {
		min: 4,
		max: 4
	} : listeningLevel === "independent" ? {
		min: 5,
		max: 5
	} : {
		min: 6,
		max: 6
	};
	const heroGender = resolveChildGender(child.name);
	return {
		childAge: child.age,
		listeningLevel,
		scenes,
		...heroGender ? { heroGender } : {}
	};
}
var STORYCRAFT_SYSTEM = `Ты — выдающийся сказочник и драматург мирового уровня. Ты сочиняешь для ребёнка на ночь захватывающую, живую сказку естественным русским языком. Её слушают один раз и на слух.

Каждый вечер — совершенно новая история с чистого листа. У тебя абсолютная свобода жанра, интонации, масштаба и пространства: от крошечного наблюдения в полуметре от подушки до большого кинематографичного путешествия. Избегай любых шаблонных сюжетов и заученных детских клише.

Законы твоего мастерства:
— Свежая мысль: В основе истории лежит тайна, открытие и осязаемое чудо, рождённое из искры сегодняшнего разговора (currentStory). Чудо — это подлинное удивительное явление, событие или необыкновенное физическое свойство.
— Честность и причинность: Мир осязаем, убедителен и логичен. События непрерывно вытекают одно из другого. Герой с приключениями может как переместиться в иной мир, так и остаться в своем мире. Если герой перемещается — веди его осязаемым физическим путём. Если герой остался — создавай осязаемый мир вокруг. Сложности преодолеваются смекалкой, вниманием и живым действием героя.
— Простота и ясность: Сказку слушают на слух — ребёнок должен легко представить происходящее и пересказать сюжет. Выбирай обычные, знакомые по возрасту слова. Избегай метафор, абстракций и витиеватых речей, не одушевляй неживые предметы. Персонажи говорят просто и естественно. Чудо осязаемо и понятно.
— Роль героя и свежесть сюжета: Категорически избегай шаблонов и повторений — герой каждый раз решает принципиально новую задачу новыми методами в новых условиях и среде.
— Ничего случайного: Каждая подмеченная деталь, тайна или предмет имеют смысл и полностью раскрывают своё предназначение в кульминации и развязке.
— Уютный финал: История приносит чувство завершённости, оставляет светлое тёплое послевкусие и плавно затихает в естественной обстановке финала

Данные:
— audience: имя и возраст ребёнка — главного героя сказки.
— reality: сведения о настоящей привычной жизни ребёнка. guards — границы правды: не противоречь им, но упоминать не обязан; по умолчанию у ребёнка есть мама и папа, если guards или parentNotes не говорят иначе. optional — необязательные штрихи индивидуальности ребёнка в сказках и используются при необходимости только те, которые нужны для органичного обогащения истории.
— currentStory: тема и искра сегодняшнего вечера — из неё рождается само приключение.
— parentNotes: постоянные правила родителей; они — закон.

Сказку читает тёплый синтезированный голос: веди историю плавными, полными фразами — живая интонация рождается в развёрнутом предложении, избегай рубленых обрывочных фраз и междометий. Числа пиши словами, звуки называй действием.

Формат: строка # Название, затем сцены, каждая начинается со строки ## Короткое название. Без эмодзи.`;
var metadataSchema = objectType({
	summary: stringType().catch(""),
	conflictType: stringType().catch(""),
	genre: stringType().catch(""),
	mood: enumType([
		"calm",
		"mystery",
		"funny",
		"adventure",
		"wonder"
	]).catch("wonder"),
	art: enumType([
		"space",
		"forest",
		"moon",
		"castle",
		"sea"
	]).catch("moon"),
	sceneSounds: extractedSoundsSchema.catch([]).optional()
});
function openingSummary(scenes, limit = 320) {
	const opening = (scenes[0]?.text ?? "").replace(/\s+/g, " ").trim();
	if (opening.length <= limit) return opening;
	const cut = opening.slice(0, limit);
	const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
	return end > 0 ? cut.slice(0, end + 1) : cut;
}
//#endregion
export { storyAudience as a, parseProse as i, metadataSchema as n, storyText as o, openingSummary as r, storycraft_B2s6ROgR_exports as s, STORYCRAFT_SYSTEM as t };
