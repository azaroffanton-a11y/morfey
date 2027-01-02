import { r as __exportAll } from "../_runtime.mjs";
import { a as enumType, c as objectType, t as arrayType, u as stringType } from "../_libs/zod.mjs";
//#region src/lib/journal.ts
var journal_exports = /* @__PURE__ */ __exportAll({
	JOURNAL_PAGE: () => 40,
	appendVoiceLine: () => appendVoiceLine,
	dropUnheardSpeech: () => dropUnheardSpeech,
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
//#endregion
export { voiceTranscriptSchema as i, dropUnheardSpeech as n, journal_exports as r, appendVoiceLine as t };
