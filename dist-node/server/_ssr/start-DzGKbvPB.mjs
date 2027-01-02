import { t as accountToken } from "./account-B2XVc_MU.mjs";
import { n as renderErrorPage } from "./ssr.mjs";
import { t as createMiddleware } from "./createMiddleware-CPcHzidz.mjs";
import { t as createCsrfMiddleware } from "./createCsrfMiddleware-ClorZ3Ry.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/start-DzGKbvPB.js
function dedupeSerializationAdapters(deduped, serializationAdapters) {
	for (let i = 0, len = serializationAdapters.length; i < len; i++) {
		const current = serializationAdapters[i];
		if (!deduped.has(current)) {
			deduped.add(current);
			if (current.extends) dedupeSerializationAdapters(deduped, current.extends);
		}
	}
}
var createStart = (getOptions) => {
	return {
		getOptions: async () => {
			const options = await getOptions();
			if (options.serializationAdapters) {
				const deduped = /* @__PURE__ */ new Set();
				dedupeSerializationAdapters(deduped, options.serializationAdapters);
				options.serializationAdapters = Array.from(deduped);
			}
			return options;
		},
		createMiddleware
	};
};
var attachAccount = createMiddleware({ type: "function" }).client(async ({ next }) => {
	const token = await accountToken();
	return next({ headers: token ? { Authorization: `Bearer ${token}` } : {} });
});
var errorMiddleware = createMiddleware().server(async ({ next, request }) => {
	if (new URL(request.url).pathname.startsWith("/lovable/")) return next();
	try {
		return await next();
	} catch (error) {
		if (error != null && typeof error === "object" && "statusCode" in error) throw error;
		console.error(error);
		return new Response(renderErrorPage(), {
			status: 500,
			headers: { "content-type": "text/html; charset=utf-8" }
		});
	}
});
var csrfMiddleware = createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === "serverFn" });
var startInstance = createStart(() => ({
	functionMiddleware: [attachAccount],
	requestMiddleware: [errorMiddleware, csrfMiddleware],
	defaultSsr: false
}));
//#endregion
export { startInstance };
