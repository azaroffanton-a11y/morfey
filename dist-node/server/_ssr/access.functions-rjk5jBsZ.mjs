import { c as objectType, u as stringType } from "../_libs/zod.mjs";
import { l as createServerFn } from "./createServerFn-CgowwrJG.mjs";
import { t as createServerRpc } from "./createServerRpc-GOmxILDW.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/access.functions-rjk5jBsZ.js
async function caller() {
	const { getRequest } = await import("./server-CIsNdXIw.mjs").then((n) => n.n);
	const headers = getRequest().headers;
	return {
		address: headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "none",
		authorization: headers.get("authorization")
	};
}
async function own() {
	const { ownBackend } = await import("./owner.server-BThomT8E.mjs").then((n) => n.t).then((n) => n.t);
	if (!ownBackend()) throw new Error("Sign-in by the service's own code is not set up here");
}
var requestAccessCode_createServerFn_handler = createServerRpc({
	id: "cc94814446bf0b3a4d8df25449a7d664bea22396867051101fe2f03cb4b07b4d",
	name: "requestAccessCode",
	filename: "src/lib/access.functions.ts"
}, (opts) => requestAccessCode.__executeServer(opts));
var requestAccessCode = createServerFn({ method: "POST" }).inputValidator((input) => objectType({ email: stringType().max(400) }).strict().parse(input)).handler(requestAccessCode_createServerFn_handler, async ({ data }) => {
	await own();
	const { requestCode } = await import("./access.server-DErnG25N.mjs");
	return { outcome: await requestCode(data.email, (await caller()).address) };
});
var confirmAccessCode_createServerFn_handler = createServerRpc({
	id: "05a3ec5079d9aae99589ee1ebff1a8ab0e434afe52751cd573c5c8e697ba8ed3",
	name: "confirmAccessCode",
	filename: "src/lib/access.functions.ts"
}, (opts) => confirmAccessCode.__executeServer(opts));
var confirmAccessCode = createServerFn({ method: "POST" }).inputValidator((input) => objectType({
	email: stringType().max(400),
	code: stringType().max(16)
}).strict().parse(input)).handler(confirmAccessCode_createServerFn_handler, async ({ data }) => {
	await own();
	const { confirmCode } = await import("./access.server-DErnG25N.mjs");
	return { session: await confirmCode(data.email, data.code, (await caller()).address) };
});
var currentAccount_createServerFn_handler = createServerRpc({
	id: "2f0fbfe47f86e5eae1669d65c3809d154021aa548cb4dd2acb6c530f2d394127",
	name: "currentAccount",
	filename: "src/lib/access.functions.ts"
}, (opts) => currentAccount.__executeServer(opts));
var currentAccount = createServerFn({ method: "GET" }).handler(currentAccount_createServerFn_handler, async () => {
	await own();
	const { bearer } = await import("./owner.server-BThomT8E.mjs").then((n) => n.t).then((n) => n.t);
	const token = bearer((await caller()).authorization);
	if (!token) return { account: null };
	const { sessionAccount } = await import("./access.server-DErnG25N.mjs");
	return { account: await sessionAccount(token) };
});
var endAccountSession_createServerFn_handler = createServerRpc({
	id: "45bbde46e495ef4783da0e184531d5223bf95ca3e924fa721b07c6496e6f0a2b",
	name: "endAccountSession",
	filename: "src/lib/access.functions.ts"
}, (opts) => endAccountSession.__executeServer(opts));
var endAccountSession = createServerFn({ method: "POST" }).handler(endAccountSession_createServerFn_handler, async () => {
	await own();
	const { bearer } = await import("./owner.server-BThomT8E.mjs").then((n) => n.t).then((n) => n.t);
	const token = bearer((await caller()).authorization);
	if (token) {
		const { endSession } = await import("./access.server-DErnG25N.mjs");
		await endSession(token);
	}
	return { ok: true };
});
//#endregion
export { confirmAccessCode_createServerFn_handler, currentAccount_createServerFn_handler, endAccountSession_createServerFn_handler, requestAccessCode_createServerFn_handler };
