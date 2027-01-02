import { a as enumType, c as objectType, o as literalType, u as stringType } from "../_libs/zod.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/episodic-context-DN10aM7-.js
var contextNoteSchema = objectType({
	text: stringType().trim().min(1).max(300),
	evidence: stringType().trim().min(1).max(300),
	time: enumType([
		"past",
		"now",
		"ahead"
	]).optional().catch(void 0),
	imagined: literalType(true).optional().catch(void 0)
});
function groundedContextNotes(entries, sources) {
	const notes = entries.slice(0, 12).flatMap((entry) => {
		const parsed = contextNoteSchema.safeParse(entry);
		if (!parsed.success || !sources.some((source) => source.includes(parsed.data.evidence))) return [];
		const { time, imagined, ...note } = parsed.data;
		return [{
			...note,
			...time ? { time } : {},
			...imagined ? { imagined } : {}
		}];
	});
	return notes.filter((note, index) => !notes.some((other, at) => at !== index && other.evidence.includes(note.evidence) && (other.evidence.length > note.evidence.length || at < index)));
}
//#endregion
export { groundedContextNotes as t };
