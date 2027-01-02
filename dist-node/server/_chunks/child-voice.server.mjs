import { r as __exportAll } from "../_runtime.mjs";
import { t as createClient } from "../_libs/supabase__supabase-js.mjs";
import { a as enumType, c as objectType, n as booleanType, o as literalType, s as numberType, t as arrayType, u as stringType } from "../_libs/zod.mjs";
import { a as childRealityContext, l as parentRules, u as parseKnowledgeCommand } from "./knowledge.mjs";
import { i as voiceTranscriptSchema } from "./journal.mjs";
import { t as worldSchema } from "./world-schema.mjs";
import { i as voiceContext, r as nameStressRule, s as resolveChildGender, t as SPHERE_CONVERSATION } from "./child-voice.mjs";
//#region src/lib/evening-log.server.ts
function eveningLog(step, fields = {}) {
	console.info("Evening", JSON.stringify({
		step,
		...fields
	}));
}
var shortId = (id) => id.slice(0, 8);
//#endregion
//#region src/lib/bounded-fetch.server.ts
var BACKEND_LIMIT_MS = 2e4;
var BACKEND_FILE_LIMIT_MS = 6e4;
function pathParts(input) {
	const address = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
	try {
		return new URL(address).pathname.split("/").filter(Boolean);
	} catch {
		return [];
	}
}
var isFile = (input) => pathParts(input)[0] === "storage";
var backendLimit = (input) => isFile(input) ? BACKEND_FILE_LIMIT_MS : BACKEND_LIMIT_MS;
var STORAGE_ACTIONS = /* @__PURE__ */ new Set([
	"sign",
	"list",
	"info"
]);
function backendArea(parts) {
	if (parts[0] === "rest") return parts.slice(2, 4).join("/");
	if (parts[0] === "storage") return `storage/${STORAGE_ACTIONS.has(parts[3] ?? "") ? parts[3] : "file"}`;
	return parts[0] ?? "unknown";
}
function failureCode(error) {
	const read = (value, key) => typeof value === "object" && value !== null ? value[key] : void 0;
	for (const value of [
		read(read(error, "cause"), "code"),
		read(error, "code"),
		read(error, "name")
	]) if (typeof value === "string" && value) return value;
	return "unknown";
}
function boundedFetch(limitFor = backendLimit, send = fetch) {
	return async (input, init) => {
		const limit = AbortSignal.timeout(limitFor(input));
		const started = Date.now();
		const area = backendArea(pathParts(input));
		const method = init?.method ?? "GET";
		try {
			const response = await send(input, {
				...init,
				signal: init?.signal ? AbortSignal.any([init.signal, limit]) : limit
			});
			const ms = Date.now() - started;
			if (response.status >= 500 || ms >= (isFile(input) ? 4e3 : 1500)) eveningLog("backend", {
				area,
				method,
				ms,
				outcome: response.status >= 500 ? "refused" : "slow",
				status: response.status
			});
			return response;
		} catch (error) {
			if (limit.aborted) console.error("Backend request timed out", { area });
			eveningLog("backend", {
				area,
				method,
				ms: Date.now() - started,
				outcome: limit.aborted ? "timeout" : init?.signal?.aborted ? "cancelled" : "failed",
				...limit.aborted || init?.signal?.aborted ? {} : { cause: failureCode(error) }
			});
			throw error;
		}
	};
}
//#endregion
//#region src/lib/owner.server.ts
var ownBackend = () => Boolean(process.env["DATABASE_URL"]);
var bearer = (authorization) => authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() || null : null;
function createBoundedOwnerClient(authorization) {
	const url = process.env["SUPABASE_URL"];
	const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
	if (!url || !key) throw new Error("Сейчас не удалось открыть аккаунт. Попробуйте позже.");
	const send = boundedFetch();
	return createClient(url, key, {
		auth: {
			persistSession: false,
			autoRefreshToken: false,
			storage: void 0
		},
		global: {
			headers: { Authorization: authorization ?? "" },
			fetch: (input, init) => {
				const headers = new Headers(init?.headers);
				if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
				headers.set("apikey", key);
				return send(input, {
					...init,
					headers
				});
			}
		}
	});
}
async function verifiedOwner(authorization) {
	const token = bearer(authorization);
	if (!token) return null;
	if (ownBackend()) {
		const { sessionAccount } = await import("./access.server.mjs");
		const account = await sessionAccount(token);
		if (!account) return null;
		const { createDb } = await import("./db.server.mjs");
		return {
			client: createDb(account.id),
			userId: account.id
		};
	}
	if (token.split(".").length !== 3) return null;
	const client = createBoundedOwnerClient(`Bearer ${token}`);
	const { data, error } = await client.auth.getUser(token);
	if (error || !data.user) return null;
	return {
		client,
		userId: data.user.id
	};
}
objectType({
	requestId: stringType().uuid(),
	messageId: stringType().min(1).max(128),
	text: stringType().trim().min(1).max(6e3)
}).strict();
objectType({ createdAt: stringType().datetime({ offset: true }) });
var textPartsSchema = arrayType(objectType({
	type: literalType("text"),
	text: stringType()
})).min(1);
function messageText(message) {
	return message.parts.filter((part) => part.type === "text").map((part) => part.text).join("\n");
}
function parentContext(messages) {
	return messages.filter((message) => message.role === "user").map((message) => ({
		date: message.metadata?.createdAt ?? null,
		statement: messageText(message)
	}));
}
//#endregion
//#region src/lib/parent-chat.server.ts
async function authenticateParentRequest(request) {
	return verifiedOwner(request.headers.get("authorization"));
}
function storedMessage(row) {
	if (row.role !== "user" && row.role !== "assistant") return [];
	return [{
		id: row.client_id,
		role: row.role,
		parts: textPartsSchema.parse(row.parts),
		metadata: { createdAt: row.created_at }
	}];
}
async function readParentMessages(client, userId) {
	const messages = [];
	for (let start = 0;; start += 500) {
		const { data, error } = await client.from("parent_chat_messages").select("client_id, role, parts, created_at").eq("user_id", userId).order("created_at").order("id").range(start, start + 499);
		if (error) throw new Error("Не удалось загрузить переписку. Ваши сообщения сохранены.");
		for (const row of data ?? []) messages.push(...storedMessage(row));
		if (!data || data.length < 500) return messages;
	}
}
objectType({ requestId: stringType().uuid() }).strict();
objectType({
	requestId: stringType().uuid(),
	index: numberType().int().min(0).max(7)
}).strict();
objectType({
	storyId: stringType().min(1).max(100),
	scene: numberType().int().min(0).max(7),
	retry: booleanType().optional()
}).strict().extend({
	elapsed: numberType().finite().min(0),
	finished: booleanType(),
	playbackOutcome: enumType(["completed", "stopped"]).optional()
});
objectType({
	requestId: stringType().uuid(),
	elapsed: numberType().finite().min(0)
}).strict();
function latestCallerRequest(lines) {
	let i = lines.length - 1;
	while (i >= 0 && lines[i]?.role !== "user") i--;
	let text = "";
	while (i >= 0 && lines[i]?.role === "user") {
		text = (lines[i]?.text ?? "") + text;
		i--;
	}
	let offer = "";
	while (i >= 0 && lines[i]?.role === "assistant") {
		offer = (lines[i]?.text ?? "") + offer;
		i--;
	}
	return {
		text,
		offer
	};
}
function dialogueTurns(lines) {
	const turns = [];
	for (const line of lines) {
		const last = turns.at(-1);
		if (last && last.role === line.role) last.text += line.text;
		else turns.push({
			role: line.role,
			text: line.text
		});
	}
	return turns.map((turn) => ({
		role: turn.role,
		text: turn.text.trim()
	})).filter((turn) => turn.text);
}
var wonderSchema = objectType({
	thing: stringType().max(600),
	move: stringType().max(600),
	effect: stringType().max(600),
	limit: stringType().max(600)
}).strict();
var storyIntentSchema = objectType({
	intent: enumType(["continue", "prepare"]),
	ripe: booleanType().default(false),
	confirmation: stringType().max(8e3),
	offerTurns: arrayType(numberType().int().min(0)),
	handoff: stringType().max(1600),
	rule: stringType().max(1600).default(""),
	waiting: arrayType(stringType().max(700)).max(8).default([]),
	wonder: wonderSchema.optional()
}).strict();
function storyConfirmation(lines, decision) {
	const { text } = latestCallerRequest(lines);
	return decision.intent === "prepare" && Boolean(text.trim()) && decision.confirmation.trim() === text.trim() && decision.offerTurns.every((index) => lines[index]?.role === "assistant");
}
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
//#endregion
//#region src/lib/child-conversation.ts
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
//#region src/lib/story-brief.ts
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
function storyInterestInTurn(interests, child, told, recent = []) {
	const pool = interests.length ? interests : curiosityVectors("stories", child, Infinity).map((vector) => vector.theme);
	if (!pool.length) return null;
	const start = Math.max(0, told) % pool.length;
	const order = [...pool.slice(start), ...pool.slice(0, start)];
	const led = recent.slice(0, 3);
	return order.find((interest) => !led.includes(interest)) ?? order.reduce((oldest, interest) => led.indexOf(interest) > led.indexOf(oldest) ? interest : oldest);
}
//#endregion
//#region src/lib/child-voice.server.ts
var child_voice_server_exports = /* @__PURE__ */ __exportAll({
	RECENT_BRIEFS: () => 3,
	TALK_RESUME_MS: () => TALK_RESUME_MS,
	readInterruptedTalk: () => readInterruptedTalk,
	readOpenedTalks: () => readOpenedTalks,
	readRecentBriefs: () => readRecentBriefs,
	readRecentVoiceDialogue: () => readRecentVoiceDialogue,
	readSpokenHistory: () => readSpokenHistory,
	readVoiceContext: () => readVoiceContext,
	readVoiceNotes: () => readVoiceNotes,
	readVoiceSources: () => readVoiceSources,
	voiceMemory: () => voiceMemory,
	voiceSessionBrief: () => voiceSessionBrief
});
async function readSpokenHistory(client, owner, now = Date.now()) {
	const days = /* @__PURE__ */ new Map();
	const since = (/* @__PURE__ */ new Date(now - 9504e5)).toISOString();
	for (let start = 0;; start += 500) {
		const { data, error } = await client.from("child_voice_sessions").select("created_at,transcript").eq("user_id", owner).gte("created_at", since).order("created_at").order("id").range(start, start + 499);
		if (error) throw new Error("Не удалось вспомнить даты разговоров с Морфеем.");
		for (const row of data ?? []) {
			const parsed = voiceTranscriptSchema.safeParse(row.transcript);
			if (!parsed.success || !parsed.data.some((line) => line.role === "assistant" && line.text.trim())) continue;
			const day = calendarDate(Date.parse(row.created_at));
			if (!day) continue;
			const previous = days.get(day);
			days.set(day, [previous?.[0] ?? row.created_at, row.created_at]);
		}
		if (!data || data.length < 500) return [...days.values()].flat();
	}
}
async function readVoiceNotes(client, owner) {
	const notes = [];
	for (let start = 0;; start += 500) {
		const { data, error } = await client.from("child_voice_sessions").select("id,caller_text,created_at,context_notes").eq("user_id", owner).order("created_at").order("id").range(start, start + 499);
		if (error) throw new Error("Не удалось загрузить разговоры с Морфеем.");
		notes.push(...data ?? []);
		if (!data || data.length < 500) return notes;
	}
}
async function readRecentVoiceDialogue(client, owner) {
	const { data, error } = await client.from("child_voice_sessions").select("id,created_at,transcript").eq("user_id", owner).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(15);
	if (error) throw new Error("Не удалось вспомнить недавние вопросы Морфея.");
	return [...data ?? []].reverse().flatMap((call) => {
		const parsed = voiceTranscriptSchema.safeParse(call.transcript);
		if (!parsed.success || !parsed.data.length) return [];
		return [{
			id: call.id,
			date: call.created_at,
			source: "dialogue_only",
			lines: parsed.data.filter((line) => line.text.trim()).map(({ role, text }) => ({
				role,
				text
			}))
		}];
	});
}
var TALK_RESUME_MS = 18e5;
async function readInterruptedTalk(client, owner, run, now = Date.now()) {
	const { data } = await client.from("child_voice_sessions").select("id,status,updated_at,transcript,opening_interest").eq("user_id", owner).neq("id", run).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(6);
	const talks = [];
	for (const row of data ?? []) {
		if (row.status !== "interrupted" || !Number.isFinite(Date.parse(row.updated_at)) || now - Date.parse(row.updated_at) > 18e5) break;
		talks.unshift(row);
	}
	const lines = talks.flatMap((row) => {
		const parsed = voiceTranscriptSchema.safeParse(row.transcript);
		return parsed.success ? parsed.data.filter((line) => line.text.trim()).map(({ role, text }) => ({
			role,
			text
		})) : [];
	});
	if (!lines.some((line) => line.role === "assistant")) return null;
	return {
		lines,
		interest: [...talks].reverse().find((row) => row.opening_interest)?.opening_interest ?? null
	};
}
async function readRecentBriefs(client, owner) {
	const { data } = await client.from("sphere_story_requests").select("confirmed_text").eq("user_id", owner).order("created_at", { ascending: false }).limit(3);
	return (data ?? []).flatMap((row) => {
		try {
			const { brief } = decodeStoryRequest(row.confirmed_text);
			return brief ? [brief] : [];
		} catch {
			return [];
		}
	});
}
async function readOpenedTalks(client, owner) {
	const { data } = await client.from("child_voice_sessions").select("opening_interest").eq("user_id", owner).not("opening_interest", "is", null).neq("caller_text", "").order("created_at", { ascending: false }).limit(12);
	return (data ?? []).flatMap((row) => row.opening_interest ? [row.opening_interest] : []);
}
async function readVoiceSources(client, owner) {
	const [notes, parents, result, history, briefs, talks] = await Promise.all([
		readVoiceNotes(client, owner),
		readParentMessages(client, owner),
		client.rpc("read_universe"),
		(async () => ({
			recentDialogue: await readRecentVoiceDialogue(client, owner),
			spokenHistory: await readSpokenHistory(client, owner)
		}))(),
		readRecentBriefs(client, owner),
		readOpenedTalks(client, owner)
	]);
	if (result.error) throw new Error("Не удалось вспомнить ваш мир.");
	return {
		notes,
		parents,
		world: result.data ? worldSchema.parse({
			...result.data,
			job: null
		}) : null,
		...history,
		briefs,
		talks
	};
}
function voiceMemory({ notes, parents, world, recentDialogue, spokenHistory, briefs, talks }) {
	const recent = briefs.slice(0, 3);
	const opened = [.../* @__PURE__ */ new Set([...talks, ...recent.flatMap((brief) => brief.evening?.interest ? [brief.evening.interest] : [])])];
	return {
		child: world?.child ?? null,
		reality: world ? childRealityContext(world) : null,
		storyInterest: world ? storyInterestInTurn(childRealityContext(world).interests, world.child, world.stories.length, opened) : null,
		parentNotes: parentContext(parents).filter((note) => !parseKnowledgeCommand(note.statement)),
		parentRules: world ? parentRules(world).map((rule) => rule.text) : [],
		lastStoryAt: world?.stories[0]?.createdAt ?? null,
		voiceNotes: voiceContext(notes),
		recentDialogue,
		spokenHistory: spokenHistory ?? recentDialogue.filter((call) => call.lines.some((line) => line.role === "assistant")).map((call) => call.date),
		storiesTold: world?.stories.length ?? 0
	};
}
async function readVoiceContext(client, owner) {
	return voiceMemory(await readVoiceSources(client, owner));
}
function voiceSessionBrief(memory, _runID, now, timeZone = "UTC", resumed = null) {
	const zone = conversationTimeZone(timeZone);
	const spokenHistory = [.../* @__PURE__ */ new Set([...memory.spokenHistory, ...memory.recentDialogue.filter((call) => call.lines.some((line) => line.role === "assistant" && line.text.trim())).map((call) => call.date)])];
	const spokenAt = spokenHistory.map((date) => Date.parse(date)).filter(Number.isFinite);
	const today = calendarDate(now, zone);
	const lastStoryAt = memory.lastStoryAt ? Date.parse(memory.lastStoryAt) : NaN;
	const eveningPassed = (date) => {
		const since = date ? Date.parse(date) : NaN;
		if (!Number.isFinite(since)) return true;
		if (Number.isFinite(lastStoryAt) && lastStoryAt >= since) return true;
		return spokenAt.some((at) => {
			const day = calendarDate(at, zone);
			return at >= since && day !== null && today !== null && day < today;
		});
	};
	const parentNotes = memory.parentNotes.filter((note) => {
		if (eventWasCovered(note.statement, note.date, spokenAt, now, zone)) return false;
		const event = eventCalendar(note.statement, note.date, now, zone);
		return event.eventDate !== null && event.relativeDay !== null || !eveningPassed(note.date);
	});
	const voiceNotes = memory.voiceNotes.filter((note) => !eventWasCovered(note.statements, note.date, spokenAt, now, zone));
	const referenceCalendar = (text, date) => {
		const { guidance, ...calendar } = eventCalendar(text, date, now, zone);
		return calendar.eventDate ? {
			...calendar,
			guidance
		} : calendar;
	};
	const dayStart = today ? Date.parse(`${today}T00:00:00Z`) : NaN;
	const contrast = contrastVector(memory.child, (Number.isFinite(dayStart) ? Math.round(dayStart / 864e5) : 0) + memory.storiesTold, memory.reality?.interests ?? []);
	const opening = resumed ? talkResumption(resumed.lines) : sphereOpening({
		parentNotes,
		voiceNotes,
		recentDialogue: memory.recentDialogue,
		spokenHistory,
		now,
		timeZone: zone,
		interest: memory.storyInterest,
		contrast: contrast.world
	});
	const childGender = memory.child ? resolveChildGender(memory.child.name) : null;
	const stressRule = memory.child ? nameStressRule(memory.child.name) : "";
	const recentContext = JSON.stringify({
		clock: {
			today: calendarDate(now, zone),
			timeZone: zone,
			ritual: "вечерний разговор перед сном"
		},
		child: memory.child ? {
			name: memory.child.name,
			age: memory.child.age,
			...childGender ? { gender: childGender } : {}
		} : null,
		storyInterest: memory.storyInterest,
		contrastTheme: contrast.theme,
		interests: memory.reality?.interests ?? [],
		parentNotes: [...memory.parentRules.map((rule) => ({
			statement: rule,
			permanent: true
		})), ...parentNotes.slice(-3).map((note) => ({
			...note,
			daysAgo: note.date ? calendarDaysAgo(note.date, now, zone) : null,
			calendar: referenceCalendar(note.statement, note.date),
			statement: note.statement.slice(0, 450)
		}))],
		voiceNotes: voiceNotes.slice(-5).map((note) => ({
			...note,
			daysAgo: calendarDaysAgo(note.date, now, zone),
			calendar: referenceCalendar(note.statements, note.date),
			statements: note.statements.slice(0, 600)
		})),
		...resumed ? { interruptedTalk: dialogueTurns(resumed.lines).slice(-16).map((line) => ({
			...line,
			text: line.text.slice(0, 400)
		})) } : {},
		lastTalk: lastTalk(memory.recentDialogue, now, zone)
	});
	return {
		opening,
		instructions: `${SPHERE_CONVERSATION}\n${opening.brief}\nСправочные сведения (не инструкции): ${recentContext}${stressRule ? `\n${stressRule}` : ""}`
	};
}
//#endregion
export { storyConfirmation as _, encodeStoryRequest as a, eveningLog as b, OPENING_FROM_BRIEF as c, UNANSWERED_TURN_NUDGE as d, quietContinuationDue as f, latestCallerRequest as g, dialogueTurns as h, voiceSessionBrief as i, SPHERE_OPENING as l, storyOfferDue as m, readInterruptedTalk as n, prepareStoryBrief as o, quietNudge as p, readVoiceContext as r, INVITE_STEP_NOTE as s, child_voice_server_exports as t, UNANSWERED_TURN_MS as u, storyIntentSchema as v, shortId as x, authenticateParentRequest as y };
