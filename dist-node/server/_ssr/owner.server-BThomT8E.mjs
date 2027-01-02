import { r as __exportAll } from "../_runtime.mjs";
import { t as createClient } from "../_libs/supabase__supabase-js.mjs";
import { t as __exportAll$1 } from "./rolldown-runtime-D7D4PA-g.mjs";
import { t as eveningLog } from "./evening-log.server-CPGLMv12.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/owner.server-BThomT8E.js
var owner_server_BThomT8E_exports = /* @__PURE__ */ __exportAll({
	n: () => verifiedOwner,
	t: () => owner_server_exports
});
var BACKEND_LIMIT_MS = 2e4;
var BACKEND_FILE_LIMIT_MS = 6e4;
function pathParts(input) {
	const address = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
	try {
		return new URL(address).pathname.split("/").filter(Boolean);
	} catch {
		return [];
	}
}
var isFile = (input) => pathParts(input)[0] === "storage";
var backendLimit = (input) => isFile(input) ? BACKEND_FILE_LIMIT_MS : BACKEND_LIMIT_MS;
var STORAGE_ACTIONS = /* @__PURE__ */ new Set([
	"sign",
	"list",
	"info"
]);
function backendArea(parts) {
	if (parts[0] === "rest") return parts.slice(2, 4).join("/");
	if (parts[0] === "storage") return `storage/${STORAGE_ACTIONS.has(parts[3] ?? "") ? parts[3] : "file"}`;
	return parts[0] ?? "unknown";
}
function failureCode(error) {
	const read = (value, key) => typeof value === "object" && value !== null ? value[key] : void 0;
	for (const value of [
		read(read(error, "cause"), "code"),
		read(error, "code"),
		read(error, "name")
	]) if (typeof value === "string" && value) return value;
	return "unknown";
}
function boundedFetch(limitFor = backendLimit, send = fetch) {
	return async (input, init) => {
		const limit = AbortSignal.timeout(limitFor(input));
		const started = Date.now();
		const area = backendArea(pathParts(input));
		const method = init?.method ?? "GET";
		try {
			const response = await send(input, {
				...init,
				signal: init?.signal ? AbortSignal.any([init.signal, limit]) : limit
			});
			const ms = Date.now() - started;
			if (response.status >= 500 || ms >= (isFile(input) ? 4e3 : 1500)) eveningLog("backend", {
				area,
				method,
				ms,
				outcome: response.status >= 500 ? "refused" : "slow",
				status: response.status
			});
			return response;
		} catch (error) {
			if (limit.aborted) console.error("Backend request timed out", { area });
			eveningLog("backend", {
				area,
				method,
				ms: Date.now() - started,
				outcome: limit.aborted ? "timeout" : init?.signal?.aborted ? "cancelled" : "failed",
				...limit.aborted || init?.signal?.aborted ? {} : { cause: failureCode(error) }
			});
			throw error;
		}
	};
}
var owner_server_exports = /* @__PURE__ */ __exportAll$1({
	bearer: () => bearer,
	createBoundedOwnerClient: () => createBoundedOwnerClient,
	ownBackend: () => ownBackend,
	verifiedOwner: () => verifiedOwner
});
var ownBackend = () => Boolean(process.env["DATABASE_URL"]);
var bearer = (authorization) => authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() || null : null;
function createBoundedOwnerClient(authorization) {
	const url = process.env["SUPABASE_URL"];
	const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
	if (!url || !key) throw new Error("Сейчас не удалось открыть аккаунт. Попробуйте позже.");
	const send = boundedFetch();
	return createClient(url, key, {
		auth: {
			persistSession: false,
			autoRefreshToken: false,
			storage: void 0
		},
		global: {
			headers: { Authorization: authorization ?? "" },
			fetch: (input, init) => {
				const headers = new Headers(init?.headers);
				if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
				headers.set("apikey", key);
				return send(input, {
					...init,
					headers
				});
			}
		}
	});
}
async function verifiedOwner(authorization) {
	const token = bearer(authorization);
	if (!token) return null;
	if (ownBackend()) {
		const { sessionAccount } = await import("./access.server-DErnG25N.mjs");
		const account = await sessionAccount(token);
		if (!account) return null;
		const { createDb } = await import("./db.server-YHtUBO2z.mjs");
		return {
			client: createDb(account.id),
			userId: account.id
		};
	}
	if (token.split(".").length !== 3) return null;
	const client = createBoundedOwnerClient(`Bearer ${token}`);
	const { data, error } = await client.auth.getUser(token);
	if (error || !data.user) return null;
	return {
		client,
		userId: data.user.id
	};
}
//#endregion
export { verifiedOwner as n, owner_server_BThomT8E_exports as t };
