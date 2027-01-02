import { c as objectType, u as stringType } from "../_libs/zod.mjs";
import { l as createServerFn } from "./createServerFn-CgowwrJG.mjs";
import { t as createServerRpc } from "./createServerRpc-GOmxILDW.mjs";
import { t as requireOwner } from "./owner.middleware-BXV1XrYi.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/parent-chat.functions-t22LRvsC.js
var loadParentChat_createServerFn_handler = createServerRpc({
	id: "fe281376509b309c26039656ffa40fce3a9bbd0f21bb78d9e9d77ced1a394e8e",
	name: "loadParentChat",
	filename: "src/lib/parent-chat.functions.ts"
}, (opts) => loadParentChat.__executeServer(opts));
var loadParentChat = createServerFn({ method: "POST" }).middleware([requireOwner]).handler(loadParentChat_createServerFn_handler, async ({ context }) => {
	const { readParentMessages } = await import("./parent-chat.server-Qs0ceGej.mjs").then((n) => n.n).then((n) => n.n);
	const { voiceTranscriptSchema } = await import("./journal-BPJRH-eO.mjs").then((n) => n.s).then((n) => n.s);
	const { worldSchema } = await import("./world-schema-CXo2bmmq.mjs").then((n) => n.i).then((n) => n.i);
	const readVoices = async () => {
		const notes = [];
		for (let start = 0;; start += 500) {
			const { data, error } = await context.supabase.from("child_voice_sessions").select("id,caller_text,created_at,transcript").eq("user_id", context.userId).order("created_at").order("id").range(start, start + 499);
			if (error) throw new Error("Не удалось загрузить разговоры с Морфеем.");
			for (const row of data ?? []) notes.push({
				...row,
				transcript: voiceTranscriptSchema.parse(row.transcript)
			});
			if (!data || data.length < 500) return notes;
		}
	};
	const readRequests = async () => {
		const requests = [];
		for (let start = 0;; start += 500) {
			const { data, error } = await context.supabase.from("sphere_story_requests").select("id,status,story_id,creating_at,finished_at,playback_outcome").eq("user_id", context.userId).order("created_at").order("id").range(start, start + 499);
			if (error) throw new Error("Не удалось загрузить историю сказок.");
			requests.push(...data ?? []);
			if (!data || data.length < 500) return requests;
		}
	};
	const readWorld = async () => {
		const { data: raw, error } = await context.supabase.rpc("read_universe");
		if (error || !raw) throw new Error("Не удалось загрузить мир ребёнка.");
		return worldSchema.parse({
			...raw,
			job: null
		});
	};
	const readRunning = async () => {
		const { data, error } = await context.supabase.from("parent_chat_turns").select("request_id").eq("user_id", context.userId).eq("status", "running").maybeSingle();
		if (error) throw new Error("Не удалось проверить последний ответ.");
		return data?.request_id ?? null;
	};
	const [messages, voiceNotes, storyRequests, world, activeRequest] = await Promise.all([
		readParentMessages(context.supabase, context.userId),
		readVoices(),
		readRequests(),
		readWorld(),
		readRunning()
	]);
	return {
		messages,
		voiceNotes,
		storyRequests,
		world,
		activeRequest
	};
});
var cancelParentResponse_createServerFn_handler = createServerRpc({
	id: "f7463314247b12da6bd795564018f61bc493b5c86b071006ad658e47366d59ed",
	name: "cancelParentResponse",
	filename: "src/lib/parent-chat.functions.ts"
}, (opts) => cancelParentResponse.__executeServer(opts));
var cancelParentResponse = createServerFn({ method: "POST" }).middleware([requireOwner]).inputValidator((input) => objectType({ requestId: stringType().uuid() }).strict().parse(input)).handler(cancelParentResponse_createServerFn_handler, async ({ context, data }) => {
	const { error } = await context.supabase.rpc("end_parent_chat", { p_request: data.requestId });
	if (error) throw new Error("Не удалось остановить ответ. Обновите переписку.");
	return { ok: true };
});
//#endregion
export { cancelParentResponse_createServerFn_handler, loadParentChat_createServerFn_handler };
