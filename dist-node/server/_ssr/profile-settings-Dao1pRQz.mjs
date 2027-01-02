import { t as childSchema } from "./world-schema-CXo2bmmq.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/profile-settings-Dao1pRQz.js
function clearedScopes(scope) {
	return scope === "history" ? ["world", "history"] : [scope];
}
function identityChange(field, value) {
	const text = field === "name" ? childSchema.shape.name.parse(value) : String(childSchema.shape.age.int().parse(value.trim() ? Number(value) : NaN));
	return {
		key: `child:${field}`,
		category: "fact",
		text,
		deleted: false
	};
}
//#endregion
export { identityChange as n, clearedScopes as t };
