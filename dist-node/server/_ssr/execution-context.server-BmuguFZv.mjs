import { r as __exportAll } from "../_runtime.mjs";
import { t as __exportAll$1 } from "./rolldown-runtime-D7D4PA-g.mjs";
import { AsyncLocalStorage } from "node:async_hooks";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/execution-context.server-BmuguFZv.js
var execution_context_server_BmuguFZv_exports = /* @__PURE__ */ __exportAll({
	n: () => keepAlive,
	r: () => withExecution,
	t: () => execution_context_server_exports
});
var execution_context_server_exports = /* @__PURE__ */ __exportAll$1({
	keepAlive: () => keepAlive,
	withExecution: () => withExecution
});
var current = new AsyncLocalStorage();
function withExecution(ctx, work) {
	const waitUntil = ctx?.waitUntil;
	if (typeof waitUntil !== "function") return work();
	return current.run({ waitUntil: (task) => waitUntil.call(ctx, task) }, work);
}
function keepAlive(task) {
	current.getStore()?.waitUntil(task.catch(() => {}));
}
//#endregion
export { keepAlive as n, withExecution as r, execution_context_server_BmuguFZv_exports as t };
