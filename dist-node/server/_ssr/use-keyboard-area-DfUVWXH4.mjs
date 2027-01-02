import { o as __toESM } from "../_runtime.mjs";
import { a as enumType, c as objectType, o as literalType, s as numberType, t as arrayType, u as stringType } from "../_libs/zod.mjs";
import { a as require_react, i as require_jsx_runtime } from "../_libs/@ai-sdk/react+[...].mjs";
import { l as createServerFn } from "./createServerFn-CgowwrJG.mjs";
import { t as createSsrRpc } from "./createSsrRpc-pvZekBKd.mjs";
import { d as knowledgeTagSchema } from "./knowledge-DwuPFrC1.mjs";
import { t as requireOwner } from "./owner.middleware-BXV1XrYi.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/use-keyboard-area-DfUVWXH4.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
/** Fade only labels whose single line actually overflows. */
function TagLabel({ text }) {
	const ref = (0, import_react.useRef)(null);
	const [clipped, setClipped] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		const el = ref.current;
		if (!el) return;
		const measure = () => setClipped(el.scrollWidth > el.clientWidth + 1);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(el);
		return () => observer.disconnect();
	}, [text]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		ref,
		className: "memory-tag-label",
		"data-clipped": clipped ? "" : void 0,
		children: text
	});
}
var completeIntroduction = createServerFn({ method: "POST" }).middleware([requireOwner]).inputValidator((input) => objectType({
	name: stringType().trim().min(1).max(30),
	age: numberType().int().min(2).max(12),
	interests: arrayType(stringType().trim().min(1).max(100)).max(30)
}).strict().parse(input)).handler(createSsrRpc("2999eff83eae788ceb113e115caa7773e0acd87ac9a44e335230219bc2bc7f4c"));
var saveKnowledge = createServerFn({ method: "POST" }).middleware([requireOwner]).inputValidator((input) => knowledgeTagSchema.omit({
	source: true,
	addedAt: true
}).strict().parse(input)).handler(createSsrRpc("84ce4268e8c191611f231b7bbc9ef26ac5cf15c1555342ca7680e74746a7a2e7"));
var clearAccountData = createServerFn({ method: "POST" }).middleware([requireOwner]).inputValidator((input) => objectType({
	scope: enumType([
		"history",
		"world",
		"account"
	]),
	confirmation: literalType("Удалить")
}).strict().parse(input)).handler(createSsrRpc("3b18452bf0af0174060c52de094dc86779f81fb68f91c942ad1dbcbcc311da99"));
/** Smaller gaps are browser bars or a status bar the phone left out, never a keyboard. */
var KEYBOARD_MIN = 120;
/** The visible box in whole pixels while a keyboard is shown, otherwise `null`. */
function keyboardArea(layoutHeight, view) {
	if (layoutHeight - view.height < KEYBOARD_MIN) return null;
	return {
		top: Math.round(view.offsetTop),
		height: Math.round(view.height)
	};
}
function useKeyboardArea() {
	return (0, import_react.useCallback)((element) => {
		const view = window.visualViewport;
		if (!element || !view) return;
		let shown = false;
		const apply = () => {
			if (Math.abs(view.scale - 1) > .01) return;
			const area = keyboardArea(document.documentElement.clientHeight, view);
			if (area) {
				element.style.setProperty("--keyboard-top", `${area.top}px`);
				element.style.setProperty("--keyboard-height", `${area.height}px`);
			}
			element.dataset["keyboard"] = String(area !== null);
			if (shown && !area) window.scrollTo(0, 0);
			shown = area !== null;
		};
		apply();
		view.addEventListener("resize", apply);
		view.addEventListener("scroll", apply);
		return () => {
			view.removeEventListener("resize", apply);
			view.removeEventListener("scroll", apply);
		};
	}, []);
}
//#endregion
export { useKeyboardArea as a, saveKnowledge as i, clearAccountData as n, completeIntroduction as r, TagLabel as t };
