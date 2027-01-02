import { c as objectType } from "../_libs/zod.mjs";
import { l as createServerFn } from "./createServerFn-CgowwrJG.mjs";
import { t as createServerRpc } from "./createServerRpc-GOmxILDW.mjs";
import { n as voiceSchema, r as worldSchema, t as childSchema } from "./world-schema-CXo2bmmq.mjs";
import { t as requireOwner } from "./owner.middleware-BXV1XrYi.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/universe.functions-DGtjhCM7.js
var toJson = (value) => JSON.parse(JSON.stringify(value));
var resetCloudUniverse_createServerFn_handler = createServerRpc({
	id: "dfff3a44a317532cd58772a061c7fab047489b970c8cf3d2dbfb1196e01f891d",
	name: "resetCloudUniverse",
	filename: "src/lib/universe.functions.ts"
}, (opts) => resetCloudUniverse.__executeServer(opts));
var resetCloudUniverse = createServerFn({ method: "POST" }).middleware([requireOwner]).handler(resetCloudUniverse_createServerFn_handler, async ({ context }) => {
	const { error } = await context.supabase.rpc("reset_universe");
	if (error) throw new Error(error.message.includes("ALREADY_RUNNING") ? "Дождитесь завершения сказки перед новым стартом" : "Не удалось очистить данные Морфея");
	return { ok: true };
});
var loadUniverse_createServerFn_handler = createServerRpc({
	id: "43d2c8376b77d5ec6610c70de596a48526a7d922506baeb01e3fa98887ff615d",
	name: "loadUniverse",
	filename: "src/lib/universe.functions.ts"
}, (opts) => loadUniverse.__executeServer(opts));
var loadUniverse = createServerFn({ method: "POST" }).middleware([requireOwner]).handler(loadUniverse_createServerFn_handler, async ({ context }) => {
	const { data, error } = await context.supabase.rpc("read_universe");
	if (error) throw new Error("Не удалось загрузить данные Морфея");
	if (!data) return null;
	const world = data;
	const job = world["job"];
	if (job && typeof job === "object" && !Array.isArray(job)) {
		if (job["error"] === null) delete job["error"];
	}
	return worldSchema.parse(world);
});
var savePreferences_createServerFn_handler = createServerRpc({
	id: "b218a5a2e8492f0c6771c59e5be9a2da30266614392f6d83231f4243d58d7e6e",
	name: "savePreferences",
	filename: "src/lib/universe.functions.ts"
}, (opts) => savePreferences.__executeServer(opts));
var savePreferences = createServerFn({ method: "POST" }).middleware([requireOwner]).inputValidator((data) => objectType({
	child: childSchema.optional(),
	voice: voiceSchema.optional()
}).parse(data)).handler(savePreferences_createServerFn_handler, async ({ context, data }) => {
	if (data.child) {
		const { error } = await context.supabase.from("child_profiles").update({ data: toJson(data.child) }).eq("user_id", context.userId);
		if (error) throw new Error("Не удалось сохранить профиль");
	}
	if (data.voice) {
		const { error } = await context.supabase.from("voice_profiles").update({ data: toJson(data.voice) }).eq("user_id", context.userId);
		if (error) throw new Error("Не удалось сохранить запись");
	}
	return { ok: true };
});
//#endregion
export { loadUniverse_createServerFn_handler, resetCloudUniverse_createServerFn_handler, savePreferences_createServerFn_handler };
