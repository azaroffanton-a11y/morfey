import { r as __exportAll } from "../_runtime.mjs";
import { t as __exportAll$1 } from "./rolldown-runtime-D7D4PA-g.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/evening-log.server-CPGLMv12.js
var evening_log_server_CPGLMv12_exports = /* @__PURE__ */ __exportAll({
	n: () => evening_log_server_exports,
	r: () => shortId,
	t: () => eveningLog
});
var evening_log_server_exports = /* @__PURE__ */ __exportAll$1({
	eveningLog: () => eveningLog,
	shortId: () => shortId
});
function eveningLog(step, fields = {}) {
	console.info("Evening", JSON.stringify({
		step,
		...fields
	}));
}
var shortId = (id) => id.slice(0, 8);
//#endregion
export { evening_log_server_CPGLMv12_exports as n, shortId as r, eveningLog as t };
