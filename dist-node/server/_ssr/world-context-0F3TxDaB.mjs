import { a as enumType, c as objectType, o as literalType, t as arrayType, u as stringType } from "../_libs/zod.mjs";
import { f as memoryTags, s as childRealityContext } from "./knowledge-DwuPFrC1.mjs";
import { c as storyConfirmation, f as wonderSchema, i as latestCallerRequest, n as dialogueTurns } from "./sphere-story-B3OXGUqU.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/child-conversation-CFq0YUQS.js
function eventWasCovered(text, date, spokenAt, now, timeZone = "UTC") {
	const event = eventCalendar(text, date, now, timeZone);
	const eventDate = event.eventDate;
	if (!eventDate || event.relativeDay === null || event.relativeDay > 0 || !date) return false;
	const age = calendarDaysAgo(date, now, timeZone);
	if (age !== null && age > 10) return true;
	const since = Date.parse(date);
	return spokenAt.some((at) => {
		const day = calendarDate(at, timeZone);
		return at >= since && day !== null && day >= eventDate;
	});
}
function conversationTimeZone(zone = "UTC") {
	try {
		return new Intl.DateTimeFormat("en", { timeZone: zone }).resolvedOptions().timeZone;
	} catch {
		return "UTC";
	}
}
function calendarDate(at, timeZone = "UTC") {
	if (!Number.isFinite(at)) return null;
	const parts = new Intl.DateTimeFormat("en", {
		timeZone: conversationTimeZone(timeZone),
		year: "numeric",
		month: "2-digit",
		day: "2-digit"
	}).formatToParts(at);
	const part = (type) => parts.find((entry) => entry.type === type)?.value;
	return `${part("year")}-${part("month")}-${part("day")}`;
}
var dayNumber = (date) => Date.parse(`${date}T00:00:00Z`) / 864e5;
function calendarDaysAgo(date, now, timeZone = "UTC") {
	const then = calendarDate(Date.parse(date), timeZone);
	const today = calendarDate(now, timeZone);
	return then && today ? Math.max(0, dayNumber(today) - dayNumber(then)) : null;
}
function eventCalendar(text, date, now, timeZone = "UTC") {
	const sourceDate = date ? calendarDate(Date.parse(date), timeZone) : null;
	const today = calendarDate(now, timeZone);
	const references = [...text.toLowerCase().matchAll(/(?<![а-яё])(послезавтра|позавчера|завтра|сегодня|вчера)(?![а-яё])/gu)];
	const word = references.length === 1 ? references[0]?.[0] : void 0;
	const offset = word ? {
		позавчера: -2,
		вчера: -1,
		сегодня: 0,
		завтра: 1,
		послезавтра: 2
	}[word] : void 0;
	if (!sourceDate || !today || offset === void 0) return {
		sourceDate,
		eventDate: null,
		relativeDay: null,
		guidance: "Срок события не определён: спроси о нём без предположения, что оно уже прошло."
	};
	const eventDay = dayNumber(sourceDate) + offset;
	const eventDate = (/* @__PURE__ */ new Date(eventDay * 864e5)).toISOString().slice(0, 10);
	const relativeDay = eventDay - dayNumber(today);
	const label = relativeDay === 0 ? "сегодня" : relativeDay === -1 ? "вчера" : relativeDay === 1 ? "завтра" : eventDate;
	return {
		sourceDate,
		eventDate,
		relativeDay,
		guidance: relativeDay < 0 ? `Срок события: ${label} (${eventDate}). Спроси, как всё прошло, не утверждая, что событие состоялось.` : relativeDay === 0 ? `Срок события: сегодня (${eventDate}). Спроси о нём сегодня; время и завершение неизвестны.` : `Срок события: ${label} (${eventDate}), ещё впереди. Спроси, как он готовится.`
	};
}
function seedNumber(seed) {
	let number = 0;
	for (const character of seed) number = number * 31 + character.charCodeAt(0) >>> 0;
	return number;
}
var INTEREST_DOMAINS = {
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
	expeditions: "экспедиция|экспедиции|экспедиций|путешествия|путешествий|путешествиями|кругосветное путешествие|кругосветные путешествия".split("|")
};
var OLDEST = 99;
var vectors = [
	{
		id: "animal-homes",
		domain: "wildlife",
		tags: ["норы", "звериные тропы"],
		from: 0,
		to: 5,
		name: "норы и тропы зверей",
		theme: "лесные норы и тайные звериные тропы: кто куда спешит ночью",
		world: "лесных нор и тайных звериных троп"
	},
	{
		id: "big-machines",
		domain: "machines",
		tags: ["пожарные машины", "подъемные краны"],
		from: 0,
		to: 6,
		name: "большие машины",
		theme: "большие машины за работой: экскаватор, подъёмный кран, пожарная машина",
		world: "подъёмных кранов, экскаваторов и пожарных машин"
	},
	{
		id: "fog-train",
		domain: "rail",
		tags: ["поезд сквозь туман"],
		from: 0,
		to: 6,
		name: "поезд сквозь туман",
		theme: "поезд, который идёт сквозь туман, тоннели и высокие мосты",
		world: "поезда, идущего сквозь туман и тоннели"
	},
	{
		id: "lighthouse",
		domain: "ocean",
		tags: [
			"маяк",
			"маяки",
			"маяков"
		],
		from: 0,
		to: 6,
		name: "маяк и ночное море",
		theme: "маяк над ночным морем и корабли, которым он светит",
		world: "маяка над ночным морем"
	},
	{
		id: "giant-trees",
		domain: "forest",
		tags: ["дупла", "гнезда"],
		from: 0,
		to: 6,
		name: "деревья-великаны",
		theme: "деревья-великаны с дуплами, гнёздами и подвесными мостами",
		world: "деревьев-великанов и подвесных мостов"
	},
	{
		id: "water-ice",
		domain: "rivers",
		tags: ["кораблики", "льдины"],
		from: 0,
		to: 5,
		name: "ручьи и льдины",
		theme: "весенние ручьи, льдины и кораблики, уплывающие к большой реке",
		world: "весенних ручьёв, льдин и корабликов"
	},
	{
		id: "sea-shore",
		domain: "ocean",
		tags: ["крабы", "ракушки"],
		from: 0,
		to: 6,
		name: "морской берег",
		theme: "морской берег: киты, крабы, ракушки и гроты в скалах",
		world: "морского берега с китами, крабами и гротами"
	},
	{
		id: "sky-lights",
		domain: "aviation",
		tags: [
			"луна",
			"радуга",
			"облака"
		],
		from: 0,
		to: 6,
		name: "небо над головой",
		theme: "небо: воздушные шары, облака, радуга, луна и звёзды",
		world: "воздушных шаров, облаков и радуги"
	},
	{
		id: "snow-north",
		domain: "polar",
		tags: ["олени", "упряжки"],
		from: 0,
		to: 6,
		name: "снежный север",
		theme: "снежный север: олени, собачьи упряжки и высокие сугробы",
		world: "снежного севера с оленями и упряжками"
	},
	{
		id: "baby-animals",
		domain: "wildlife",
		tags: ["звериные малыши"],
		from: 0,
		to: 5,
		name: "звериные малыши",
		theme: "звериные малыши и их первый большой поход",
		world: "звериных малышей и их первого похода"
	},
	{
		id: "deep-sea",
		domain: "ocean",
		tags: ["глубины океана", "подводное плавание"],
		from: 6,
		to: OLDEST,
		name: "глубины океана",
		theme: "глубины океана: батискаф, светящиеся рыбы, затонувшие корабли",
		world: "океанских глубин и затонувших кораблей"
	},
	{
		id: "polar",
		domain: "polar",
		tags: ["полярная ночь"],
		from: 6,
		to: OLDEST,
		name: "ледокол и полярная ночь",
		theme: "полярные льды: ледокол, полярная ночь и северное сияние",
		world: "ледоколов, полярных льдов и северного сияния"
	},
	{
		id: "elements",
		domain: "geology",
		tags: ["горячие источники"],
		from: 6,
		to: OLDEST,
		name: "вулканы и гейзеры",
		theme: "вулканы, гейзеры и горячие источники на краю земли",
		world: "вулканов, гейзеров и горячих источников"
	},
	{
		id: "sailing",
		domain: "ocean",
		tags: [
			"парусный спорт",
			"парусник",
			"парусники"
		],
		from: 6,
		to: OLDEST,
		name: "парусник по звёздам",
		theme: "старинный парусник, который идёт через океан по звёздам",
		world: "старинных парусников и пути по звёздам"
	},
	{
		id: "observatory",
		domain: "astronomy",
		tags: ["обсерватория", "обсерватории"],
		from: 6,
		to: OLDEST,
		name: "обсерватория над облаками",
		theme: "горная обсерватория над облаками и огромный телескоп",
		world: "горной обсерватории над облаками"
	},
	{
		id: "caves",
		domain: "geology",
		tags: ["спелеология", "спелеологией"],
		from: 6,
		to: OLDEST,
		name: "пещеры и кристаллы",
		theme: "пещеры с огромными кристаллами и подземными озёрами",
		world: "пещер с кристаллами и подземными озёрами"
	},
	{
		id: "lost-cities",
		domain: "archaeology",
		tags: ["затерянные города"],
		from: 6,
		to: OLDEST,
		name: "затерянные города",
		theme: "затерянные города в джунглях и пирамиды с потайными ходами",
		world: "затерянных городов в джунглях"
	},
	{
		id: "rare-craft",
		domain: "aviation",
		tags: ["вездеход", "вездеходы"],
		from: 6,
		to: 10,
		name: "дирижабли и гидропланы",
		theme: "необычные аппараты: дирижабль, гидроплан, вездеход",
		world: "дирижаблей, гидропланов и вездеходов"
	},
	{
		id: "space",
		domain: "astronomy",
		tags: ["марсоход", "марсоходы"],
		from: 6,
		to: OLDEST,
		name: "космос вблизи",
		theme: "космос вблизи: станция в невесомости, марсоходы, кольца Сатурна",
		world: "космических станций, марсоходов и колец Сатурна"
	},
	{
		id: "ancient-finds",
		domain: "paleontology",
		tags: ["янтарь"],
		from: 5,
		to: 10,
		name: "динозавры и раскопки",
		theme: "динозавры и раскопки: кости, следы в камне, янтарь",
		world: "динозавров и древних раскопок"
	},
	{
		id: "trails",
		domain: "navigation",
		tags: ["следы зверей"],
		from: 6,
		to: OLDEST,
		name: "следы и тайные знаки",
		theme: "следопыты: тайные знаки, следы зверей, путь по компасу",
		world: "следопытов, тайных знаков и компаса"
	},
	{
		id: "treasures",
		domain: "geology",
		tags: [
			"клады",
			"кладов",
			"метеориты",
			"метеоритов"
		],
		from: 6,
		to: 10,
		name: "клады и метеориты",
		theme: "клады, самоцветы и упавшие метеориты",
		world: "кладов, самоцветов и упавших метеоритов"
	},
	{
		id: "mountain-express",
		domain: "rail",
		tags: ["ночной экспресс"],
		from: 6,
		to: OLDEST,
		name: "ночной экспресс",
		theme: "ночной экспресс, который идёт через горный перевал",
		world: "ночного экспресса через горный перевал"
	},
	{
		id: "desert",
		domain: "desert",
		tags: ["песчаные бури"],
		from: 6,
		to: OLDEST,
		name: "пустыня и караваны",
		theme: "пустыня: караваны, барханы, оазисы и песчаные бури",
		world: "пустынь, караванов и оазисов"
	},
	{
		id: "jungle",
		domain: "jungle",
		tags: ["висячие мосты"],
		from: 6,
		to: OLDEST,
		name: "джунгли",
		theme: "джунгли: лианы, висячие мосты и река с порогами",
		world: "джунглей, лиан и висячих мостов"
	},
	{
		id: "working-animals",
		domain: "mountains",
		tags: ["собаки-спасатели", "собаки следопыты"],
		from: 6,
		to: 10,
		name: "горные спасатели",
		theme: "горные спасатели и их собаки, которые находят путь в метель",
		world: "горных спасателей и собак-следопытов"
	},
	{
		id: "storms",
		domain: "weather",
		tags: ["охотники за ураганами"],
		from: 7,
		to: OLDEST,
		name: "грозы и ураганы",
		theme: "грозы, молнии и охотники за ураганами",
		world: "гроз, молний и охотников за ураганами"
	},
	{
		id: "castles",
		domain: "architecture",
		tags: ["подземные ходы"],
		from: 6,
		to: OLDEST,
		name: "замки и подземные ходы",
		theme: "старинные замки, башни и подземные ходы",
		world: "старинных замков и подземных ходов"
	},
	{
		id: "wild-rivers",
		domain: "rivers",
		tags: ["пороги"],
		from: 6,
		to: OLDEST,
		name: "горные реки",
		theme: "горные реки: пороги, водопады и плот",
		world: "горных рек, порогов и водопадов"
	},
	{
		id: "savanna",
		domain: "wildlife",
		tags: [
			"саванна",
			"саванны",
			"сафари"
		],
		from: 5,
		to: 10,
		name: "саванна",
		theme: "саванна: слоны, львы и великое кочевье зверей",
		world: "саванны со слонами, львами и великим кочевьем"
	},
	{
		id: "orbit",
		domain: "astronomy",
		tags: ["орбитальная станция"],
		from: 9,
		to: OLDEST,
		name: "орбитальная станция",
		theme: "орбитальная станция на границе тени Земли",
		world: "орбитальной станции на границе тени Земли"
	},
	{
		id: "expeditions",
		domain: "expeditions",
		tags: ["великие экспедиции"],
		from: 9,
		to: OLDEST,
		name: "великие экспедиции",
		theme: "великие экспедиции: полюса, Эверест, кругосветные плавания",
		world: "экспедиций к полюсам и на Эверест"
	},
	{
		id: "investigation",
		domain: "investigation",
		tags: ["отпечатки"],
		from: 9,
		to: OLDEST,
		name: "настоящие расследования",
		theme: "настоящие расследования: отпечатки, шифровки, улики",
		world: "настоящих расследований, улик и шифровок"
	},
	{
		id: "submarine",
		domain: "ocean",
		tags: [
			"подводная лодка",
			"подводные лодки",
			"субмарина"
		],
		from: 9,
		to: OLDEST,
		name: "подводная лодка подо льдом",
		theme: "подводная лодка, которая идёт под арктическим льдом",
		world: "подводной лодки под арктическим льдом"
	},
	{
		id: "underground-rivers",
		domain: "rivers",
		tags: ["подземные реки"],
		from: 9,
		to: OLDEST,
		name: "подземные реки",
		theme: "подземные реки и залы под древними замками",
		world: "подземных рек под древними замками"
	},
	{
		id: "animal-minds",
		domain: "wildlife",
		tags: ["дельфины", "дельфинов"],
		from: 8,
		to: OLDEST,
		name: "умные звери",
		theme: "умные звери: вороны, осьминоги, дельфины и их хитрости",
		world: "дельфинов, осьминогов и их хитростей"
	},
	{
		id: "ancient-makers",
		domain: "machines",
		tags: ["древние мастера"],
		from: 9,
		to: OLDEST,
		name: "механизмы древних",
		theme: "древние мастера и их загадочные механизмы",
		world: "древних мастеров и их загадочных механизмов"
	}
];
function curiosityVectors(seed, child, count = 3) {
	const suited = vectors.filter((vector) => !child || child.age >= vector.from && child.age <= vector.to);
	const pool = suited.length ? suited : vectors;
	const start = seedNumber(seed) % pool.length;
	const stride = [
		5,
		7,
		3,
		2
	].find((step) => gcd(step, pool.length) === 1) ?? 1;
	return Array.from({ length: Math.min(count, pool.length) }, (_, index) => pool[(start + index * stride) % pool.length]).filter((vector) => vector !== void 0);
}
var gcd = (a, b) => b ? gcd(b, a % b) : a;
function shuffled(items, seed) {
	const order = [...items];
	let state = seed >>> 0;
	const random = () => {
		state = state + 1831565813 >>> 0;
		let mixed = Math.imul(state ^ state >>> 15, 1 | state);
		mixed = mixed + Math.imul(mixed ^ mixed >>> 7, 61 | mixed) ^ mixed;
		return ((mixed ^ mixed >>> 14) >>> 0) / 4294967296;
	};
	for (let index = order.length - 1; index > 0; index -= 1) {
		const other = Math.floor(random() * (index + 1));
		const held = order[index];
		order[index] = order[other];
		order[other] = held;
	}
	return order;
}
function conceptText(text) {
	return (text.normalize("NFKC").toLowerCase().replace(/ё/gu, "е").match(/[\p{L}\p{N}]+/gu) ?? []).join(" ");
}
function namesConcept(text, aliases) {
	return aliases.some((alias) => ` ${text} `.includes(` ${conceptText(alias)} `));
}
function contrastInterestDomains(interests) {
	const texts = interests.map(conceptText);
	return Object.keys(INTEREST_DOMAINS).filter((domain) => texts.some((text) => namesConcept(text, INTEREST_DOMAINS[domain]) || vectors.some((vector) => vector.domain === domain && namesConcept(text, vector.tags))));
}
function contrastVector(child, turn, interests = []) {
	const suited = vectors.filter((vector) => !child || child.age >= vector.from && child.age <= vector.to);
	const aged = suited.length ? suited : vectors;
	const covered = new Set(contrastInterestDomains(interests));
	const fresh = aged.filter((vector) => !covered.has(vector.domain));
	const pool = fresh.length ? fresh : aged;
	const step = Math.max(0, Math.floor(Number.isFinite(turn) ? turn : 0));
	const round = Math.floor(step / pool.length);
	const order = (index) => shuffled(pool, seedNumber(`${child?.name ?? ""}:${index}`));
	const kept = Math.min(3, Math.floor(pool.length / 4));
	const current = order(round);
	const closing = round > 0 && kept > 0 ? order(round - 1).slice(-kept) : [];
	const head = current.slice(0, current.length - kept);
	return [
		...head.filter((vector) => !closing.includes(vector)),
		...head.filter((vector) => closing.includes(vector)),
		...current.slice(current.length - kept)
	][step % pool.length] ?? pool[0];
}
var openingHook = (world) => `поделись неожиданным реальным фактом и дай выбор из двух коротких действий приключения: первое — по теме этого факта, второе — в мире ${world}.`;
var SPARE_WORLD = "маяка над ночным морем";
var SPHERE_OPENING = `Поздоровайся, ${openingHook(SPARE_WORLD)}`;
var PARENT_NEWS_DAYS = 2;
var CHILD_PLAN_DAYS = 10;
var FOLLOW_UP_AFTER_MS = 432e5;
var bytes = (text) => new TextEncoder().encode(text).length;
var oneLine = (text) => text.replace(/\s+/gu, " ").trim();
var clip = (text, limit) => {
	const characters = [...oneLine(text)];
	return characters.length > limit ? `${characters.slice(0, limit).join("").trimEnd()}…` : characters.join("");
};
var OPENING_FROM_BRIEF = "Начни разговор сейчас: поздоровайся тепло и коротко и возьми первый подходящий вариант из «Первой реплики».";
function sphereOpening({ parentNotes, voiceNotes, recentDialogue, now, timeZone = "UTC", interest, contrast, spokenHistory }) {
	const age = (date) => date ? calendarDaysAgo(date, now, timeZone) : null;
	const theme = interest?.trim() ? clip(interest, 60) : "";
	const hook = theme ? `начни разговор с темы ${theme}: ${openingHook(contrast?.trim() || SPARE_WORLD)}` : openingHook(contrast?.trim() || SPARE_WORLD);
	const timing = (text, date) => {
		const event = eventCalendar(text, date, now, timeZone);
		return `Записано: ${event.sourceDate ?? "дата неизвестна"}. ${event.guidance}`;
	};
	const spokenAt = (spokenHistory ?? recentDialogue.filter((call) => call.lines.some((line) => line.role === "assistant")).map((call) => call.date)).map((date) => Date.parse(date)).filter(Number.isFinite).sort((a, b) => a - b);
	const greetedAt = spokenAt.at(-1) ?? NaN;
	const unseen = (date) => !Number.isFinite(greetedAt) || date !== null && Date.parse(date) >= greetedAt;
	const followUpOpen = (date, text) => {
		const since = date ? Date.parse(date) : NaN;
		if (!Number.isFinite(since)) return false;
		const event = eventCalendar(text, date, now, timeZone);
		if (event.eventDate && event.relativeDay !== null) {
			if (event.relativeDay > 0) return false;
			return !eventWasCovered(text, date, spokenAt, now, timeZone);
		}
		const first = spokenAt.find((at) => at >= since) ?? since;
		return !spokenAt.some((at) => at - first >= FOLLOW_UP_AFTER_MS);
	};
	const news = parentNotes.flatMap((note) => {
		const days = age(note.date);
		return days !== null && days <= PARENT_NEWS_DAYS && unseen(note.date) && note.statement.trim() ? [{
			days,
			text: note.statement,
			date: note.date
		}] : [];
	}).slice(-3).reverse();
	const expected = parentNotes.flatMap((note) => {
		const days = age(note.date);
		return days !== null && days >= 1 && days <= CHILD_PLAN_DAYS && !unseen(note.date) && eventCalendar(note.statement, note.date, now, timeZone).eventDate !== null && followUpOpen(note.date, note.statement) && note.statement.trim() ? [{
			days,
			text: note.statement,
			date: note.date
		}] : [];
	}).slice(-2).reverse();
	const ahead = voiceNotes.flatMap((note) => {
		const days = age(note.date);
		return days !== null && note.statements.trim() ? [{
			...note,
			days
		}] : [];
	}).filter((note) => !note.imagined && note.when === "ahead" && note.days <= CHILD_PLAN_DAYS && followUpOpen(note.date, note.statements)).slice(-3);
	const awaited = ahead.length > 0 || expected.length > 0;
	const variants = [];
	if (news.length) variants.push(`Свежее о ребёнке, от новых к старым: ${news.map((note) => `«${clip(note.text, 400)}» ${timing(note.text, note.date)}`).join("; ")}. Если это новость о нём самом — скажи о ней по-дружески и задай один лёгкий вопрос.`);
	if (expected.length) variants.push(`Ты уже знал о ребёнке: ${expected.map((note) => `«${clip(note.text, 300)}» ${timing(note.text, note.date)}`).join("; ")}. Если это ожидаемое событие о нём — задай один вопрос с учётом указанного срока.`);
	if (ahead.length) variants.push(`Ребёнок сам ждал: ${ahead.map((note) => `${note.about ? `${clip(note.about, 160)}: ` : ""}«${clip(note.statements, 300)}» ${timing(note.statements, note.date)}`).join("; ")}. Назови событие и задай один вопрос с учётом указанного срока.`);
	if (!news.length && !awaited) variants.push(`${hook[0]?.toUpperCase() ?? ""}${hook.slice(1)}`);
	else variants.push(`Ничего не подошло — ${hook}`);
	const kind = news.length ? "parent" : awaited ? "awaited" : "default";
	const brief = ["Первая реплика этого разговора. Поздоровайся одной тёплой короткой репликой и возьми первый подходящий вариант; говори о деле как друг, который сам в курсе. Приветствие о событии — отдельная реплика: дослушай и тепло поддержи разговор о нём, и только когда эта тема естественно закончится, в отдельной реплике перейди к storyInterest.", ...variants.map((text, index) => `${index + 1}) ${text}`)].filter(Boolean).join("\n");
	const top = news[0]?.text;
	const awaitedLead = "Поздоровайся одной фразой. Есть в «Первой реплике» ожидаемое событие — назови его и спроси о нём с учётом срока. Иначе ";
	const otherwise = bytes(awaitedLead + hook) <= 480 ? hook : "возьми последний вариант «Первой реплики».";
	const command = (quote) => !top ? awaited ? `${awaitedLead}${otherwise}` : `Поздоровайся и ${hook}` : `Поздоровайся тепло и коротко: «${quote}». Один простой короткий вопрос с учётом срока из «Первой реплики».`;
	let limit = 90;
	let text = command(clip(top ?? "", limit));
	while (bytes(text) > 480 && limit > 0) {
		limit -= 4;
		text = command(clip(top ?? "", Math.max(limit, 0)));
	}
	if (bytes(text) > 480) text = OPENING_FROM_BRIEF;
	return {
		kind,
		command: text,
		brief
	};
}
function lastTalk(recent, now, timeZone = "UTC") {
	const call = recent.at(-1);
	if (!call) return null;
	const said = dialogueTurns(call.lines).filter((line) => line.role === "user").map((line) => line.text);
	return said.length ? {
		daysAgo: calendarDaysAgo(call.date, now, timeZone),
		childSaid: clip(said.join(" / "), 1800)
	} : null;
}
var HANDOFF_SAFETY_MS = 9e4;
var RESUME_LEAD = "Разговор продолжается после паузы: скажи «Ты вернулся, я тебя очень ждал!» и ";
var RESUME_BRIEF = "Это продолжение прерванного разговора: interruptedTalk — то, что вы уже сказали друг другу. Продолжай с того же места.";
function closingSentences(text, limit) {
	const sentences = oneLine(text).split(/(?<=[.!?…])\s+/u);
	let kept = "";
	for (let index = sentences.length - 1; index >= 0; index--) {
		const next = kept ? `${sentences[index]} ${kept}` : sentences[index] ?? "";
		if ([...next].length > limit) break;
		kept = next;
	}
	return kept;
}
function talkResumption(lines) {
	const last = dialogueTurns(lines).at(-1);
	const question = last?.role === "assistant" ? closingSentences(last.text, 110) : "";
	return {
		kind: "default",
		command: last?.role === "assistant" ? `${RESUME_LEAD}повтори свой последний вопрос${question ? `: «${question}»` : ""}.` : `${RESUME_LEAD}ответь на последние слова ребёнка.`,
		brief: RESUME_BRIEF
	};
}
var INVITE_STEP_NOTE = "Образ сложился: по-дружески предложи сказку про то, что сегодня зацепило.";
function storyOfferDue(ripe, childTurns, nudgedAt) {
	if (nudgedAt.length >= 2) return false;
	const last = nudgedAt.at(-1);
	if (last !== void 0 && childTurns - last < 3) return false;
	return ripe && childTurns >= 2 || nudgedAt.length === 0 && childTurns >= 4;
}
var UNANSWERED_TURN_MS = 4500;
var UNANSWERED_TURN_NUDGE = "Ребёнок закончил говорить и ждёт твоего ответа. Сразу подхвати его последние слова: откликнись по-дружески и оставь ему следующий ход.";
var CHILD_QUIET_NUDGE = "Ребёнок молчит: вопрос оказался трудным. Ничего нового не начинай. Одной короткой фразой спроси о том же совсем просто, чтобы хватило одного слова.";
var CHILD_QUIET_LAST = "Он снова молчит: ему хочется слушать, а не отвечать. Больше не расспрашивай. Одной тёплой фразой скажи, что у тебя для него сказка, и спроси только: рассказывать?";
var quietNudge = (continued) => continued === 0 ? CHILD_QUIET_NUDGE : CHILD_QUIET_LAST;
function quietContinuationDue(lastSpeaker, continued) {
	return lastSpeaker === "assistant" && continued < 2;
}
function callerQuiet(state) {
	return state.open && !state.reported && state.quietMs >= 7e3;
}
var speechPayload = (text) => [...text].every((character) => {
	const code = character.charCodeAt(0);
	return !"<>[]{}".includes(character) && (code >= 32 || character === "\n" || character === "\r" || character === "	");
});
function storyHandoff(candidate, _previous = []) {
	const clean = candidate.trim();
	return !clean || clean.length > 1600 || !speechPayload(clean) || !/[.!…][»”"]?$/u.test(clean) || clean.includes("?") ? "" : clean;
}
function storyWaitingLines(candidates, _previous = []) {
	return candidates.map((line) => line.trim()).filter((line) => Boolean(line) && line.length <= 700 && speechPayload(line) && /[.!?…][»”"]?$/u.test(line)).slice(0, 4);
}
//#endregion
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/world-context-0F3TxDaB.js
var storyBriefSchema = objectType({
	source: literalType("confirmed_dialogue"),
	request: stringType().trim().min(1).max(8e3),
	acceptedOffer: stringType().max(8e3),
	callerTurns: arrayType(stringType().max(8e3)).max(32),
	prologue: arrayType(objectType({
		speaker: enumType(["sphere", "child"]),
		text: stringType().max(8e3)
	}).strict()).max(80).default([]),
	answeredLine: stringType().max(8e3).default(""),
	handoff: stringType().max(1600),
	waiting: arrayType(stringType().max(700)).max(8).default([]),
	rule: stringType().max(400).default(""),
	wonder: wonderSchema.optional(),
	heroThing: stringType().max(120).optional(),
	evening: objectType({
		interest: stringType().max(300).nullable(),
		start: stringType().max(120).optional()
	}).strict().optional(),
	listener: stringType().max(120).optional(),
	direction: stringType().max(8e3).optional(),
	openingImage: stringType().max(1600).optional()
}).strict();
var storedRequestSchema = objectType({
	kind: literalType("sphere_story_brief"),
	version: literalType(1),
	confirmation: stringType().min(1).max(8e3),
	brief: storyBriefSchema
}).strict();
function prepareStoryBrief(lines, candidate, waiting = [], decision, listener, evening) {
	const { text } = latestCallerRequest(lines);
	if (!storyConfirmation(lines, decision)) throw new Error("Story needs current confirmation");
	const acceptedOffer = [...new Set(decision.offerTurns)].sort((a, b) => a - b).map((index) => lines[index]?.text.trim() ?? "").join("\n").slice(-8e3);
	const accepted = new Set(decision.offerTurns);
	const sceneStart = Math.min(...accepted);
	const prologue = lines.flatMap((line, index) => index < sceneStart || line.role === "assistant" && !accepted.has(index) || !line.text.trim() ? [] : [{
		speaker: line.role === "assistant" ? "sphere" : "child",
		text: line.text.trim().slice(0, 8e3)
	}]).slice(-80);
	let before = lines.length - 1;
	while (before >= 0 && lines[before]?.role !== "user") before--;
	while (before >= 0 && lines[before]?.role === "user") before--;
	const answeredLine = before >= 0 && !decision.offerTurns.includes(before) ? (lines[before]?.text.trim() ?? "").slice(-8e3) : "";
	const tidy = (text) => (text ?? "").replace(/\s+/gu, " ").trim();
	const wonder = {
		thing: tidy(decision.wonder?.thing),
		move: tidy(decision.wonder?.move),
		effect: tidy(decision.wonder?.effect),
		limit: tidy(decision.wonder?.limit)
	};
	return storyBriefSchema.parse({
		source: "confirmed_dialogue",
		request: text,
		acceptedOffer,
		answeredLine,
		prologue,
		callerTurns: lines.filter((line) => line.role === "user").slice(-32).map((line) => line.text),
		handoff: storyHandoff(candidate),
		waiting: storyWaitingLines(waiting),
		...wonder.thing ? { wonder } : {},
		...listener?.trim() ? { listener: listener.trim().slice(0, 120) } : {},
		...evening ? { evening: { interest: evening.interest?.slice(0, 300) ?? null } } : {}
	});
}
function encodeStoryRequest(brief) {
	return JSON.stringify(storedRequestSchema.parse({
		kind: "sphere_story_brief",
		version: 1,
		confirmation: brief.request,
		brief
	}));
}
function decodeStoryRequest(value) {
	if (!value.trim().startsWith("{")) return {
		confirmation: value,
		brief: null
	};
	let parsed;
	try {
		parsed = JSON.parse(value);
	} catch {
		throw new Error("Invalid stored story request");
	}
	const stored = storedRequestSchema.parse(parsed);
	if (stored.confirmation !== stored.brief.request) throw new Error("Inconsistent stored story request");
	return {
		confirmation: stored.confirmation,
		brief: stored.brief
	};
}
var uid = () => Math.random().toString(36).slice(2, 10);
function storyInterestInTurn(interests, child, told, recent = []) {
	const pool = interests.length ? interests : curiosityVectors("stories", child, Infinity).map((vector) => vector.theme);
	if (!pool.length) return null;
	const start = Math.max(0, told) % pool.length;
	const order = [...pool.slice(start), ...pool.slice(0, start)];
	const led = recent.slice(0, 3);
	return order.find((interest) => !led.includes(interest)) ?? order.reduce((oldest, interest) => led.indexOf(interest) > led.indexOf(oldest) ? interest : oldest);
}
function storyFactCandidates(world) {
	return memoryTags(world, "fact").map((tag) => tag.text);
}
function storyWritingContext(world, brief = null, selected = null) {
	const { identity } = childRealityContext(world);
	return {
		reality: selected ? {
			identity,
			guards: selected.guards,
			optional: selected.optional
		} : { identity },
		currentStory: brief ? {
			request: brief.request,
			spokenBridge: [brief.handoff, ...brief.waiting].filter(Boolean),
			...brief.prologue.length ? { prologue: brief.prologue } : { acceptedOffer: brief.acceptedOffer },
			...brief.answeredLine ? { answeredLine: brief.answeredLine } : {},
			...brief.prologue.length || brief.acceptedOffer.trim() ? {} : { callerTurns: brief.callerTurns.slice(-3) }
		} : null
	};
}
function mergeStory(s, g) {
	const id = uid();
	const now = (/* @__PURE__ */ new Date()).toISOString();
	const story = {
		id,
		title: g.title,
		summary: g.summary,
		...g.conflictType ? { conflictType: g.conflictType } : {},
		genre: g.genre,
		mood: g.mood ?? "wonder",
		createdAt: now,
		scenes: g.scenes.map((sc) => ({
			...sc,
			art: g.art ?? "castle"
		}))
	};
	return {
		storyId: id,
		next: {
			...s,
			stories: [story, ...s.stories],
			lastGeneratedAt: now,
			job: {
				id: uid(),
				status: "done",
				startedAt: now
			}
		}
	};
}
function storagePayload(world, storyId) {
	const story = world.stories.find((item) => item.id === storyId);
	if (!story) throw new Error("Story to save is missing");
	return { stories: [{
		...story,
		characterIds: [],
		locationId: "",
		artifactIds: []
	}] };
}
//#endregion
export { quietContinuationDue as C, talkResumption as D, storyOfferDue as E, lastTalk as S, sphereOpening as T, callerQuiet as _, storagePayload as a, eventCalendar as b, storyWritingContext as c, OPENING_FROM_BRIEF as d, SPHERE_OPENING as f, calendarDaysAgo as g, calendarDate as h, prepareStoryBrief as i, HANDOFF_SAFETY_MS as l, UNANSWERED_TURN_NUDGE as m, encodeStoryRequest as n, storyFactCandidates as o, UNANSWERED_TURN_MS as p, mergeStory as r, storyInterestInTurn as s, decodeStoryRequest as t, INVITE_STEP_NOTE as u, contrastVector as v, quietNudge as w, eventWasCovered as x, conversationTimeZone as y };
