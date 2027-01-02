import { l as createServerFn } from "./createServerFn-CgowwrJG.mjs";
import { t as createServerRpc } from "./createServerRpc-GOmxILDW.mjs";
import { a as narrationSchema, d as waitingSpeechSchema, r as earlyPlaybackSchema, s as playbackSchema } from "./sphere-story-B3OXGUqU.mjs";
import { t as requireOwner } from "./owner.middleware-BXV1XrYi.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/sphere-story.functions-DGoXViZB.js
var loadSphereStory_createServerFn_handler = createServerRpc({
	id: "4fcb1c384146fd41a6b05ca5fa533d109dfe96ed365a1c240e339995be911df4",
	name: "loadSphereStory",
	filename: "src/lib/sphere-story.functions.ts"
}, (opts) => loadSphereStory.__executeServer(opts));
var loadSphereStory = createServerFn({ method: "POST" }).middleware([requireOwner]).handler(loadSphereStory_createServerFn_handler, async ({ context }) => {
	const { readSphereRequest } = await import("./sphere-story.server-DAZviIKl.mjs");
	return readSphereRequest(context);
});
var loadInterruptedEvening_createServerFn_handler = createServerRpc({
	id: "e0673af6216003cea6f86b0b3d1a5fd9cd34e1796892b05a1d189a59241f838a",
	name: "loadInterruptedEvening",
	filename: "src/lib/sphere-story.functions.ts"
}, (opts) => loadInterruptedEvening.__executeServer(opts));
var loadInterruptedEvening = createServerFn({ method: "POST" }).middleware([requireOwner]).handler(loadInterruptedEvening_createServerFn_handler, async ({ context }) => {
	const { hasInterruptedEvening } = await import("./child-voice.server-DpCZJfay.mjs").then((n) => n.t).then((n) => n.t);
	return hasInterruptedEvening(context.supabase, context.userId);
});
var getWaitingSpeech_createServerFn_handler = createServerRpc({
	id: "ebb3157e0ee2920783e2b73297b90a0d330f0ca31f493a96de64205eed2061ea",
	name: "getWaitingSpeech",
	filename: "src/lib/sphere-story.functions.ts"
}, (opts) => getWaitingSpeech.__executeServer(opts));
var getWaitingSpeech = createServerFn({ method: "POST" }).middleware([requireOwner]).inputValidator(waitingSpeechSchema).handler(getWaitingSpeech_createServerFn_handler, async ({ context, data }) => {
	const { waitingSpeech } = await import("./sphere-story.server-DAZviIKl.mjs");
	return waitingSpeech(context, data.requestId, data.index);
});
var getNarrationSegment_createServerFn_handler = createServerRpc({
	id: "e0eb1646e47b70616f5240b85d852737e8518684a2a9808cfa0d2dd5434340f6",
	name: "getNarrationSegment",
	filename: "src/lib/sphere-story.functions.ts"
}, (opts) => getNarrationSegment.__executeServer(opts));
var getNarrationSegment = createServerFn({ method: "POST" }).middleware([requireOwner]).inputValidator(narrationSchema).handler(getNarrationSegment_createServerFn_handler, async ({ context, data }) => {
	const { narrationSegment } = await import("./sphere-story.server-DAZviIKl.mjs");
	return narrationSegment(context, data.storyId, data.scene, data.retry);
});
var saveSpherePlayback_createServerFn_handler = createServerRpc({
	id: "d31aaa1fbab276e7a7345912eaf5d549d473ecb7a5c724940489497c30aec60d",
	name: "saveSpherePlayback",
	filename: "src/lib/sphere-story.functions.ts"
}, (opts) => saveSpherePlayback.__executeServer(opts));
var saveSpherePlayback = createServerFn({ method: "POST" }).middleware([requireOwner]).inputValidator(playbackSchema).handler(saveSpherePlayback_createServerFn_handler, async ({ context, data }) => {
	const { error } = await context.supabase.from("sphere_story_requests").update({
		scene: data.scene,
		elapsed: data.elapsed,
		finished: data.finished,
		...data.finished && data.playbackOutcome ? { playback_outcome: data.playbackOutcome } : {}
	}).eq("user_id", context.userId).eq("story_id", data.storyId).eq("finished", false);
	if (error) throw new Error("Не удалось сохранить место прослушивания.");
	return { ok: true };
});
var saveEarlyPlayback_createServerFn_handler = createServerRpc({
	id: "6aab19dbec0505334cead2f93e69728e79da7d3aae9ecc9063a72d839c172c06",
	name: "saveEarlyPlayback",
	filename: "src/lib/sphere-story.functions.ts"
}, (opts) => saveEarlyPlayback.__executeServer(opts));
var saveEarlyPlayback = createServerFn({ method: "POST" }).middleware([requireOwner]).inputValidator(earlyPlaybackSchema).handler(saveEarlyPlayback_createServerFn_handler, async ({ context, data }) => {
	const { error } = await context.supabase.from("sphere_story_requests").update({ elapsed: data.elapsed }).eq("user_id", context.userId).eq("id", data.requestId).eq("finished", false).eq("scene", 0);
	if (error) throw new Error("Не удалось сохранить место прослушивания.");
	return { ok: true };
});
//#endregion
export { getNarrationSegment_createServerFn_handler, getWaitingSpeech_createServerFn_handler, loadInterruptedEvening_createServerFn_handler, loadSphereStory_createServerFn_handler, saveEarlyPlayback_createServerFn_handler, saveSpherePlayback_createServerFn_handler };
