import { o as __toESM } from "../_runtime.mjs";
import { a as require_react } from "../_libs/@ai-sdk/react+[...].mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/store-DgJGDVie.js
var import_react = /* @__PURE__ */ __toESM(require_react());
function createSeed() {
	return {
		child: {
			name: "",
			age: 7,
			character: "",
			hobbies: "",
			favorites: ""
		},
		voice: { status: "none" },
		stories: [],
		lastGeneratedAt: null,
		job: null
	};
}
var state = null;
var listeners = /* @__PURE__ */ new Set();
var cloudOwner = null;
function load() {
	return state ??= createSeed();
}
function replaceUniverse(next) {
	state = next;
	listeners.forEach((l) => l());
}
function setCloudOwner(owner) {
	if (cloudOwner === owner) return;
	cloudOwner = owner;
	replaceUniverse(createSeed());
}
function useUniverse() {
	return (0, import_react.useSyncExternalStore)((l) => {
		listeners.add(l);
		return () => listeners.delete(l);
	}, () => load(), () => load());
}
//#endregion
export { setCloudOwner as n, useUniverse as r, replaceUniverse as t };
