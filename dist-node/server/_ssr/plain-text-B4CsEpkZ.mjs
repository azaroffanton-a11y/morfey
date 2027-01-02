//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/plain-text-B4CsEpkZ.js
function withoutEmoji(text) {
	return text.replace(/[0-9#*]\uFE0F?\u20E3/gu, "").replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200D\uFE0E\uFE0F\u20E3\u{E0020}-\u{E007F}]/gu, "");
}
function plainMorfeyText(text) {
	const plain = withoutEmoji(text);
	return plain === text ? text : plain.replace(/[ \t]{2,}/gu, " ").replace(/[ \t]+$/gm, "");
}
//#endregion
export { withoutEmoji as n, plainMorfeyText as t };
