import { a as enumType, c as objectType, n as booleanType, s as numberType, t as arrayType, u as stringType } from "../_libs/zod.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/sphere-story-B3OXGUqU.js
var SPHERE_NARRATION_BUCKET = "sphere-narration";
var storyRequestSchema = objectType({ requestId: stringType().uuid() }).strict();
var waitingSpeechSchema = objectType({
	requestId: stringType().uuid(),
	index: numberType().int().min(0).max(7)
}).strict();
var narrationSchema = objectType({
	storyId: stringType().min(1).max(100),
	scene: numberType().int().min(0).max(7),
	retry: booleanType().optional()
}).strict();
var playbackSchema = narrationSchema.extend({
	elapsed: numberType().finite().min(0),
	finished: booleanType(),
	playbackOutcome: enumType(["completed", "stopped"]).optional()
});
var earlyPlaybackSchema = objectType({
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
function narrationText(story, scene) {
	const part = story.scenes[scene];
	if (!part) throw new Error("Эта часть сказки не найдена.");
	return part.text;
}
//#endregion
export { narrationSchema as a, storyConfirmation as c, waitingSpeechSchema as d, wonderSchema as f, latestCallerRequest as i, storyIntentSchema as l, dialogueTurns as n, narrationText as o, earlyPlaybackSchema as r, playbackSchema as s, SPHERE_NARRATION_BUCKET as t, storyRequestSchema as u };
