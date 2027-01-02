import { c as objectType, d as tupleType, o as literalType, s as numberType, t as arrayType, u as stringType } from "../_libs/zod.mjs";
import { o as storyText } from "./storycraft-B2s6ROgR.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/story-stream-On0bRETl.js
var spokenWordsSchema = arrayType(tupleType([
	stringType(),
	numberType().nonnegative(),
	numberType().nonnegative()
])).max(4e3);
function speechTokens(text) {
	return text.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu) ?? [];
}
var plain = (word) => word.toLowerCase().replace(/ё/gu, "е").replace(/[^\p{L}\p{N}]/gu, "");
function spokenIndex(words, token, index, total) {
	if (!words.length) return -1;
	const guess = Math.min(words.length - 1, Math.max(0, Math.round(total > 1 ? index * (words.length - 1) / (total - 1) : 0)));
	const target = plain(token);
	for (let distance = 0; distance <= 10; distance++) for (const at of distance ? [guess - distance, guess + distance] : [guess]) if (plain(words[at]?.[0] ?? "") === target) return at;
	return guess;
}
function spokenStartsWith(words, text) {
	const tokens = speechTokens(text).slice(0, 3);
	return tokens.length > 0 && tokens.every((token, at) => plain(words[at]?.[0] ?? "") === plain(token));
}
function speechGaps(words, lead = 0, minimum = .7) {
	const gaps = [];
	for (let i = 1; i < words.length; i++) {
		const from = (words[i - 1]?.[2] ?? 0) / 1e3 - lead;
		const to = (words[i]?.[1] ?? 0) / 1e3 - lead;
		if (to - from >= minimum) gaps.push({
			from,
			to
		});
	}
	return gaps;
}
var OWNER = "sphere.words";
var ascii = (text) => Uint8Array.from(text, (char) => char.charCodeAt(0));
function tagLength(bytes) {
	if (bytes.length < 10 || bytes[0] !== 73 || bytes[1] !== 68 || bytes[2] !== 51) return 0;
	const size = ((bytes[6] ?? 0) & 127) << 21 | ((bytes[7] ?? 0) & 127) << 14 | ((bytes[8] ?? 0) & 127) << 7 | (bytes[9] ?? 0) & 127;
	return Math.min(bytes.length, 10 + size);
}
function withSpokenWords(audio, words) {
	const body = audio.subarray(tagLength(audio));
	const payload = new TextEncoder().encode(JSON.stringify(words));
	const content = payload.length + 12 + 1;
	const size = content + 10;
	const tag = new Uint8Array(10 + size);
	tag.set(ascii("ID3"), 0);
	tag[3] = 3;
	tag.set([
		size >> 21 & 127,
		size >> 14 & 127,
		size >> 7 & 127,
		size & 127
	], 6);
	tag.set(ascii("PRIV"), 10);
	new DataView(tag.buffer).setUint32(14, content);
	tag.set(ascii(OWNER), 20);
	tag.set(payload, 33);
	const out = new Uint8Array(tag.length + body.length);
	out.set(tag, 0);
	out.set(body, tag.length);
	return out;
}
function readSpokenWords(recording) {
	try {
		const bytes = new Uint8Array(recording);
		const end = tagLength(bytes);
		if (!end || bytes[3] !== 3) return [];
		const view = new DataView(recording);
		let at = 10;
		while (at + 10 <= end) {
			const id = String.fromCharCode(...bytes.subarray(at, at + 4));
			const size = view.getUint32(at + 4);
			if (!size || at + 10 + size > end) break;
			const start = at + 10;
			if (id === "PRIV" && String.fromCharCode(...bytes.subarray(start, start + 12)) === OWNER) {
				const json = new TextDecoder().decode(bytes.subarray(start + 12 + 1, start + size));
				return spokenWordsSchema.parse(JSON.parse(json));
			}
			at = start + size;
		}
	} catch {}
	return [];
}
function firstClosedScene(streamed) {
	const raw = storyText(streamed);
	const headings = [...raw.matchAll(/^#{2,3}[ \t]+([^\n]+)\n/gm)];
	const first = headings[0];
	const next = headings[1];
	if (!first || !next) return null;
	const text = raw.slice(first.index + first[0].length, next.index).trim();
	if (!text) return null;
	return {
		title: /^#[ \t]+([^\n]+)$/m.exec(raw)?.[1]?.trim() ?? "Сказка на ночь",
		sceneTitle: first[1]?.trim() ?? "Начало",
		text
	};
}
var earlySceneSchema = objectType({
	type: literalType("first_scene"),
	requestId: stringType(),
	title: stringType(),
	sceneTitle: stringType(),
	text: stringType().min(1),
	url: stringType().url()
});
//#endregion
export { speechTokens as a, withSpokenWords as c, speechGaps as i, firstClosedScene as n, spokenIndex as o, readSpokenWords as r, spokenStartsWith as s, earlySceneSchema as t };
