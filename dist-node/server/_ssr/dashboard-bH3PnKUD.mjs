import { Y as redirect, _ as lazyRouteComponent, v as createFileRoute } from "../_libs/@tanstack/react-router+[...].mjs";
import { l as createServerFn } from "./createServerFn-CgowwrJG.mjs";
import { t as createSsrRpc } from "./createSsrRpc-pvZekBKd.mjs";
import { a as narrationSchema, d as waitingSpeechSchema, r as earlyPlaybackSchema, s as playbackSchema } from "./sphere-story-B3OXGUqU.mjs";
import { t as requireOwner } from "./owner.middleware-BXV1XrYi.mjs";
import { t as queryOptions } from "../_libs/tanstack__react-query.mjs";
import { t as cloudWorldQuery } from "./cloud-world-BLd0ZBFM.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/dashboard-bH3PnKUD.js
var loadSphereStory = createServerFn({ method: "POST" }).middleware([requireOwner]).handler(createSsrRpc("4fcb1c384146fd41a6b05ca5fa533d109dfe96ed365a1c240e339995be911df4"));
var loadInterruptedEvening = createServerFn({ method: "POST" }).middleware([requireOwner]).handler(createSsrRpc("e0673af6216003cea6f86b0b3d1a5fd9cd34e1796892b05a1d189a59241f838a"));
var getWaitingSpeech = createServerFn({ method: "POST" }).middleware([requireOwner]).inputValidator(waitingSpeechSchema).handler(createSsrRpc("ebb3157e0ee2920783e2b73297b90a0d330f0ca31f493a96de64205eed2061ea"));
var getNarrationSegment = createServerFn({ method: "POST" }).middleware([requireOwner]).inputValidator(narrationSchema).handler(createSsrRpc("e0eb1646e47b70616f5240b85d852737e8518684a2a9808cfa0d2dd5434340f6"));
var saveSpherePlayback = createServerFn({ method: "POST" }).middleware([requireOwner]).inputValidator(playbackSchema).handler(createSsrRpc("d31aaa1fbab276e7a7345912eaf5d549d473ecb7a5c724940489497c30aec60d"));
var saveEarlyPlayback = createServerFn({ method: "POST" }).middleware([requireOwner]).inputValidator(earlyPlaybackSchema).handler(createSsrRpc("6aab19dbec0505334cead2f93e69728e79da7d3aae9ecc9063a72d839c172c06"));
var sphereStoryQuery = (owner) => queryOptions({
	queryKey: ["sphere-story", owner],
	queryFn: () => loadSphereStory(),
	staleTime: 0,
	retry: false
});
var interruptedEveningQuery = (owner) => queryOptions({
	queryKey: ["interrupted-evening", owner],
	queryFn: () => loadInterruptedEvening(),
	staleTime: 0,
	retry: false
});
var $$splitComponentImporter = () => import("./dashboard-KpBY97kz.mjs");
var Route = createFileRoute("/_authenticated/dashboard")({
	loader: async ({ context }) => {
		if (!(await context.queryClient.ensureQueryData(cloudWorldQuery(context.userId)))?.onboardingComplete) throw redirect({ to: "/onboarding" });
		await Promise.all([context.queryClient.ensureQueryData(sphereStoryQuery(context.userId)), context.queryClient.ensureQueryData(interruptedEveningQuery(context.userId))]);
	},
	head: () => ({ meta: [
		{ title: "Ваш Морфей" },
		{
			name: "description",
			content: "Ваш личный вечерний мир с живым Морфеем и тёплым сказочным голосом."
		},
		{
			property: "og:title",
			content: "Ваш Морфей"
		},
		{
			property: "og:description",
			content: "Спокойный вечер начинается с одного прикосновения к Морфею."
		},
		{
			property: "og:type",
			content: "website"
		},
		{
			name: "twitter:card",
			content: "summary_large_image"
		}
	] }),
	component: lazyRouteComponent($$splitComponentImporter, "component")
});
//#endregion
export { loadSphereStory as a, sphereStoryQuery as c, interruptedEveningQuery as i, getNarrationSegment as n, saveEarlyPlayback as o, getWaitingSpeech as r, saveSpherePlayback as s, Route as t };
