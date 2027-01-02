import { t as createMiddleware } from "./createMiddleware-CPcHzidz.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/owner.middleware-BXV1XrYi.js
var requireOwner = createMiddleware({ type: "function" }).server(async ({ next }) => {
	const { getRequest } = await import("./server-CIsNdXIw.mjs").then((n) => n.n);
	const { verifiedOwner } = await import("./owner.server-BThomT8E.mjs").then((n) => n.t).then((n) => n.t);
	const owner = await verifiedOwner(getRequest().headers.get("authorization"));
	if (!owner) throw new Error("Unauthorized");
	return next({ context: {
		supabase: owner.client,
		userId: owner.userId
	} });
});
//#endregion
export { requireOwner as t };
