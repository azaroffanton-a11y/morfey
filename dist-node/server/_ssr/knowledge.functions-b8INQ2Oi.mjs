import { a as enumType, c as objectType, o as literalType, s as numberType, t as arrayType, u as stringType } from "../_libs/zod.mjs";
import { l as createServerFn } from "./createServerFn-CgowwrJG.mjs";
import { t as createServerRpc } from "./createServerRpc-GOmxILDW.mjs";
import { d as knowledgeTagSchema } from "./knowledge-DwuPFrC1.mjs";
import { t as requireOwner } from "./owner.middleware-BXV1XrYi.mjs";
import { t as clearedScopes } from "./profile-settings-Dao1pRQz.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/knowledge.functions-b8INQ2Oi.js
var completeIntroduction_createServerFn_handler = createServerRpc({
	id: "2999eff83eae788ceb113e115caa7773e0acd87ac9a44e335230219bc2bc7f4c",
	name: "completeIntroduction",
	filename: "src/lib/knowledge.functions.ts"
}, (opts) => completeIntroduction.__executeServer(opts));
var completeIntroduction = createServerFn({ method: "POST" }).middleware([requireOwner]).inputValidator((input) => objectType({
	name: stringType().trim().min(1).max(30),
	age: numberType().int().min(2).max(12),
	interests: arrayType(stringType().trim().min(1).max(100)).max(30)
}).strict().parse(input)).handler(completeIntroduction_createServerFn_handler, async ({ context, data }) => {
	const { error } = await context.supabase.rpc("complete_introduction", {
		p_name: data.name,
		p_age: data.age,
		p_interests: data.interests
	});
	if (error) throw new Error("Не удалось сохранить знакомство. Попробуйте ещё раз.");
	return { ok: true };
});
var saveKnowledge_createServerFn_handler = createServerRpc({
	id: "84ce4268e8c191611f231b7bbc9ef26ac5cf15c1555342ca7680e74746a7a2e7",
	name: "saveKnowledge",
	filename: "src/lib/knowledge.functions.ts"
}, (opts) => saveKnowledge.__executeServer(opts));
var saveKnowledge = createServerFn({ method: "POST" }).middleware([requireOwner]).inputValidator((input) => knowledgeTagSchema.omit({
	source: true,
	addedAt: true
}).strict().parse(input)).handler(saveKnowledge_createServerFn_handler, async ({ context, data }) => {
	const { error } = await context.supabase.rpc("mutate_knowledge", {
		p_key: data.key,
		p_category: data.category,
		p_text: data.text,
		p_deleted: data.deleted
	});
	if (error) throw new Error(error.message.includes("ALREADY_RUNNING") ? "Дождитесь завершения сказки, затем измените память." : "Не удалось сохранить тег. Проверьте значение и повторите.");
	return { ok: true };
});
var clearAccountData_createServerFn_handler = createServerRpc({
	id: "3b18452bf0af0174060c52de094dc86779f81fb68f91c942ad1dbcbcc311da99",
	name: "clearAccountData",
	filename: "src/lib/knowledge.functions.ts"
}, (opts) => clearAccountData.__executeServer(opts));
var clearAccountData = createServerFn({ method: "POST" }).middleware([requireOwner]).inputValidator((input) => objectType({
	scope: enumType([
		"history",
		"world",
		"account"
	]),
	confirmation: literalType("Удалить")
}).strict().parse(input)).handler(clearAccountData_createServerFn_handler, async ({ context, data }) => {
	for (const scope of clearedScopes(data.scope)) {
		const { error } = await context.supabase.rpc("clear_account_data", { p_scope: scope });
		if (error) throw new Error(error.message.includes("ALREADY_RUNNING") ? "Сначала завершите разговор или создание сказки." : "Не удалось очистить данные. Повторите очистку.");
	}
	{
		const { removeOwnedNarration } = await import("./account-storage.server-deP77yS4.mjs");
		const { narrationMedia } = await import("./media.server-CbiveWFg.mjs");
		await removeOwnedNarration(narrationMedia(context.supabase, context.userId));
		if (data.scope === "account") {
			const { error: authError } = await context.supabase.rpc("delete_own_account");
			if (authError) throw new Error("Данные очищены, но аккаунт пока не удалён. Повторите удаление.");
		}
	}
	return { ok: true };
});
//#endregion
export { clearAccountData_createServerFn_handler, completeIntroduction_createServerFn_handler, saveKnowledge_createServerFn_handler };
