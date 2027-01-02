import { r as __exportAll } from "../_runtime.mjs";
import { t as __exportAll$1 } from "./rolldown-runtime-D7D4PA-g.mjs";
import { r as resolveChildGender } from "./child-phonetics-BPz9c5RY.mjs";
import { i as voiceContext, r as nameStressRule, t as SPHERE_CONVERSATION } from "./child-voice-DN_u2k9D.mjs";
import { m as parseKnowledgeCommand, p as parentRules, s as childRealityContext } from "./knowledge-DwuPFrC1.mjs";
import { i as parentContext } from "./parent-chat-CKC-WsGc.mjs";
import { l as voiceTranscriptSchema } from "./journal-BPJRH-eO.mjs";
import { r as readParentMessages } from "./parent-chat.server-Qs0ceGej.mjs";
import { n as dialogueTurns } from "./sphere-story-B3OXGUqU.mjs";
import { D as talkResumption, S as lastTalk, T as sphereOpening, b as eventCalendar, g as calendarDaysAgo, h as calendarDate, s as storyInterestInTurn, t as decodeStoryRequest, v as contrastVector, x as eventWasCovered, y as conversationTimeZone } from "./world-context-0F3TxDaB.mjs";
import { r as worldSchema } from "./world-schema-CXo2bmmq.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/child-voice.server-DpCZJfay.js
var child_voice_server_DpCZJfay_exports = /* @__PURE__ */ __exportAll({
	i: () => voiceSessionBrief,
	n: () => readInterruptedTalk,
	r: () => readVoiceContext,
	t: () => child_voice_server_exports
});
var child_voice_server_exports = /* @__PURE__ */ __exportAll$1({
	RECENT_BRIEFS: () => 3,
	TALK_RESUME_MS: () => TALK_RESUME_MS,
	hasInterruptedEvening: () => hasInterruptedEvening,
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
async function hasInterruptedEvening(client, owner, now = Date.now()) {
	const { data, error } = await client.from("child_voice_sessions").select("id,status,updated_at,transcript").eq("user_id", owner).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle();
	if (error) throw new Error("Не удалось проверить сохранённый разговор.");
	if (!data || !["active", "interrupted"].includes(data.status) || !Number.isFinite(Date.parse(data.updated_at)) || now - Date.parse(data.updated_at) > 18e5) return false;
	const parsed = voiceTranscriptSchema.safeParse(data.transcript);
	if (!parsed.success || !parsed.data.some((line) => line.role === "assistant" && line.text.trim())) return false;
	const { data: request, error: requestError } = await client.from("sphere_story_requests").select("id").eq("user_id", owner).eq("id", data.id).maybeSingle();
	if (requestError) throw new Error("Не удалось проверить сохранённую сказку.");
	return !request;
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
export { voiceSessionBrief as i, readInterruptedTalk as n, readVoiceContext as r, child_voice_server_DpCZJfay_exports as t };
