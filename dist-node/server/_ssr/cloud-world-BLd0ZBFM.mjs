import { c as objectType } from "../_libs/zod.mjs";
import { l as createServerFn } from "./createServerFn-CgowwrJG.mjs";
import { t as createSsrRpc } from "./createSsrRpc-pvZekBKd.mjs";
import { t as replaceUniverse } from "./store-DgJGDVie.mjs";
import { n as voiceSchema, t as childSchema } from "./world-schema-CXo2bmmq.mjs";
import { t as requireOwner } from "./owner.middleware-BXV1XrYi.mjs";
import { t as queryOptions } from "../_libs/tanstack__react-query.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/cloud-world-BLd0ZBFM.js
createServerFn({ method: "POST" }).middleware([requireOwner]).handler(createSsrRpc("dfff3a44a317532cd58772a061c7fab047489b970c8cf3d2dbfb1196e01f891d"));
var loadUniverse = createServerFn({ method: "POST" }).middleware([requireOwner]).handler(createSsrRpc("43d2c8376b77d5ec6610c70de596a48526a7d922506baeb01e3fa98887ff615d"));
createServerFn({ method: "POST" }).middleware([requireOwner]).inputValidator((data) => objectType({
	child: childSchema.optional(),
	voice: voiceSchema.optional()
}).parse(data)).handler(createSsrRpc("b218a5a2e8492f0c6771c59e5be9a2da30266614392f6d83231f4243d58d7e6e"));
var cloudWorldQuery = (owner) => queryOptions({
	queryKey: ["universe", owner],
	queryFn: async () => {
		const world = await loadUniverse();
		if (world) replaceUniverse(world);
		return world;
	},
	staleTime: 0,
	retry: false
});
//#endregion
export { loadUniverse as n, cloudWorldQuery as t };
