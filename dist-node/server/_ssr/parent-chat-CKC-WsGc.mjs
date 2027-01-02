import { c as objectType, o as literalType, t as arrayType, u as stringType } from "../_libs/zod.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/parent-chat-CKC-WsGc.js
var parentRequestSchema = objectType({
	requestId: stringType().uuid(),
	messageId: stringType().min(1).max(128),
	text: stringType().trim().min(1).max(6e3)
}).strict();
var parentMetadataSchema = objectType({ createdAt: stringType().datetime({ offset: true }) });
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
function dayKey(date) {
	const value = new Date(date);
	return `${value.getFullYear()}-${value.getMonth()}-${value.getDate()}`;
}
function dayLabel(date, now = /* @__PURE__ */ new Date()) {
	if (dayKey(date) === dayKey(now.toISOString())) return "Сегодня";
	const yesterday = new Date(now);
	yesterday.setDate(yesterday.getDate() - 1);
	if (dayKey(date) === dayKey(yesterday.toISOString())) return "Вчера";
	return new Intl.DateTimeFormat("ru-RU", {
		day: "numeric",
		month: "long",
		...new Date(date).getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}
	}).format(new Date(date));
}
//#endregion
export { parentMetadataSchema as a, parentContext as i, dayLabel as n, parentRequestSchema as o, messageText as r, textPartsSchema as s, dayKey as t };
