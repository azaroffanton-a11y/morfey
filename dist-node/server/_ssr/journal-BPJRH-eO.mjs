import { r as __exportAll } from "../_runtime.mjs";
import { a as enumType, c as objectType, t as arrayType, u as stringType } from "../_libs/zod.mjs";
import { t as __exportAll$1 } from "./rolldown-runtime-D7D4PA-g.mjs";
import { l as knowledgeItems } from "./knowledge-DwuPFrC1.mjs";
import { r as messageText, t as dayKey } from "./parent-chat-CKC-WsGc.mjs";
import { t as plainMorfeyText } from "./plain-text-B4CsEpkZ.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/journal-BPJRH-eO.js
var journal_BPJRH_eO_exports = /* @__PURE__ */ __exportAll({
	a: () => journalDays,
	c: () => memoryTerms,
	i: () => highlightMemory,
	l: () => voiceTranscriptSchema,
	n: () => buildJournal,
	o: () => journalWindow,
	r: () => dropUnheardSpeech,
	s: () => journal_exports,
	t: () => appendVoiceLine
});
var journal_exports = /* @__PURE__ */ __exportAll$1({
	JOURNAL_PAGE: () => 40,
	appendVoiceLine: () => appendVoiceLine,
	buildJournal: () => buildJournal,
	dropUnheardSpeech: () => dropUnheardSpeech,
	highlightMemory: () => highlightMemory,
	journalDays: () => journalDays,
	journalWindow: () => journalWindow,
	memoryTerms: () => memoryTerms,
	voiceTranscriptSchema: () => voiceTranscriptSchema
});
var voiceTranscriptSchema = arrayType(objectType({
	role: enumType(["user", "assistant"]),
	text: stringType(),
	createdAt: stringType().datetime({ offset: true })
}));
function appendVoiceLine(lines, role, text, date, newTurn = false) {
	const last = [...lines].reverse().find((line) => line.role === role);
	if (last && !newTurn) last.text += text;
	else lines.push({
		role,
		text,
		createdAt: date
	});
}
function dropUnheardSpeech(lines, unheard) {
	if (!unheard) return;
	const last = [...lines].reverse().find((line) => line.role === "assistant");
	if (!last || !last.text.endsWith(unheard)) return;
	const index = lines.indexOf(last);
	last.text = last.text.slice(0, -unheard.length);
	if (!last.text.trim()) lines.splice(index, 1);
}
function buildJournal(messages, voices, requests, world) {
	const entries = messages.filter((m) => messageText(m).trim()).map((m) => ({
		id: m.id,
		date: m.metadata?.createdAt ?? "1970-01-01T00:00:00Z",
		author: m.role === "user" ? "parent" : "sphere",
		text: messageText(m),
		kind: "dialogue",
		message: m
	}));
	for (const voice of voices) (voice.transcript.length ? voice.transcript : voice.caller_text.trim() ? [{
		role: "user",
		text: voice.caller_text,
		createdAt: voice.created_at
	}] : []).forEach((line, index) => {
		if (line.text.trim()) entries.push({
			id: `voice-${voice.id}-${index}`,
			date: line.createdAt,
			author: line.role === "user" ? "child" : "sphere",
			text: line.text,
			kind: "dialogue"
		});
	});
	for (const story of world.stories) entries.push({
		id: `story-${story.id}`,
		date: story.createdAt,
		author: "sphere",
		text: `${story.title}\n\n${story.scenes.map((scene) => scene.text).join("\n\n")}`,
		kind: "story"
	});
	for (const request of requests) {
		if (request.creating_at) entries.push({
			id: `creating-${request.id}`,
			date: request.creating_at,
			author: "sphere",
			text: "Сказка готовится.",
			kind: "event"
		});
		if (request.finished_at) entries.push({
			id: `finished-${request.id}`,
			date: request.finished_at,
			author: "sphere",
			text: request.playback_outcome === "completed" ? "Сказка рассказана. Спокойной ночи." : request.playback_outcome === "stopped" ? "Рассказ сказки остановлен." : "Прослушивание сказки завершено.",
			kind: "event"
		});
	}
	const added = /* @__PURE__ */ new Map();
	for (const tag of world.knowledge ?? []) {
		if (!tag.addedAt || tag.source === "introduction" || tag.category === "rule") continue;
		const id = `memory-${tag.category}-${tag.addedAt}`;
		const group = added.get(id);
		if (group) group.count++;
		else added.set(id, {
			date: tag.addedAt,
			category: tag.category,
			count: 1
		});
	}
	for (const [id, group] of added) entries.push({
		id,
		date: group.date,
		author: "sphere",
		text: group.category === "fact" ? group.count > 1 ? "Добавлены факты в память." : "Добавлен факт в память." : group.count > 1 ? "Добавлены интересы в память." : "Добавлен интерес в память.",
		kind: "event"
	});
	return entries.map((entry) => entry.author === "sphere" ? {
		...entry,
		text: plainMorfeyText(entry.text)
	} : entry).sort((a, b) => Date.parse(a.date) - Date.parse(b.date) || a.id.localeCompare(b.id));
}
function memoryTerms(world) {
	const terms = [];
	const seen = /* @__PURE__ */ new Set();
	const add = (text, category) => {
		const clean = text.trim();
		const key = clean.toLocaleLowerCase("ru");
		if (clean.length < 3 || seen.has(key)) return;
		seen.add(key);
		terms.push({
			text: clean,
			kind: "child",
			category
		});
	};
	for (const tag of knowledgeItems(world)) add(tag.text, tag.category);
	return terms.sort((a, b) => b.text.length - a.text.length);
}
function highlightMemory(text, terms) {
	if (!terms.length) return [{ text }];
	const escaped = terms.map((term) => term.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
	const pattern = new RegExp(`(?<![\\p{L}\\p{N}_])(?:${escaped.join("|")})(?![\\p{L}\\p{N}_])`, "giu");
	const result = [];
	let cursor = 0;
	for (const match of text.matchAll(pattern)) {
		if (match.index > cursor) result.push({ text: text.slice(cursor, match.index) });
		const term = terms.find((item) => item.text.toLocaleLowerCase("ru") === match[0].toLocaleLowerCase("ru"));
		result.push(term ? {
			text: match[0],
			kind: term.kind,
			...term.category ? { category: term.category } : {}
		} : { text: match[0] });
		cursor = match.index + match[0].length;
	}
	if (cursor < text.length) result.push({ text: text.slice(cursor) });
	return result;
}
function journalWindow(entries, anchor, page = 40) {
	const found = anchor ? entries.findIndex((entry) => entry.id === anchor) : -1;
	const start = found >= 0 ? found : Math.max(0, entries.length - page);
	return {
		start,
		visible: entries.slice(start),
		earlier: Math.max(0, start - page)
	};
}
function journalDays(entries) {
	const days = [];
	for (const entry of entries) {
		const key = dayKey(entry.date);
		const last = days.at(-1);
		if (last?.key === key) last.entries.push(entry);
		else days.push({
			key,
			date: entry.date,
			entries: [entry]
		});
	}
	return days;
}
//#endregion
export { journalDays as a, memoryTerms as c, highlightMemory as i, voiceTranscriptSchema as l, buildJournal as n, journalWindow as o, dropUnheardSpeech as r, journal_BPJRH_eO_exports as s, appendVoiceLine as t };
