import { c as objectType, u as stringType } from "../_libs/zod.mjs";
import { Y as redirect, _ as lazyRouteComponent, v as createFileRoute } from "../_libs/@tanstack/react-router+[...].mjs";
import { l as createServerFn } from "./createServerFn-CgowwrJG.mjs";
import { t as createSsrRpc } from "./createSsrRpc-pvZekBKd.mjs";
import { t as requireOwner } from "./owner.middleware-BXV1XrYi.mjs";
import { t as queryOptions } from "../_libs/tanstack__react-query.mjs";
import { t as cloudWorldQuery } from "./cloud-world-BLd0ZBFM.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/parent-DpKs3Kx2.js
var loadParentChat = createServerFn({ method: "POST" }).middleware([requireOwner]).handler(createSsrRpc("fe281376509b309c26039656ffa40fce3a9bbd0f21bb78d9e9d77ced1a394e8e"));
var cancelParentResponse = createServerFn({ method: "POST" }).middleware([requireOwner]).inputValidator((input) => objectType({ requestId: stringType().uuid() }).strict().parse(input)).handler(createSsrRpc("f7463314247b12da6bd795564018f61bc493b5c86b071006ad658e47366d59ed"));
var parentChatQuery = (owner) => queryOptions({
	queryKey: ["parent-chat", owner],
	queryFn: () => loadParentChat(),
	staleTime: 0,
	refetchInterval: 4e3,
	refetchIntervalInBackground: false,
	retry: false
});
var $$splitComponentImporter = () => import("./parent-D6kN5FZm.mjs");
var Route = createFileRoute("/_authenticated/parent")({
	head: () => ({ meta: [
		{ title: "История общения с Морфеем — Морфей" },
		{
			name: "description",
			content: "Личная история разговоров ребёнка с Морфеем, сказок и родительских сообщений."
		},
		{
			property: "og:title",
			content: "История общения с Морфеем — Морфей"
		},
		{
			property: "og:description",
			content: "Разговоры, сказки и сообщения родителя в одном приватном чате."
		},
		{
			property: "og:type",
			content: "website"
		},
		{
			name: "twitter:card",
			content: "summary"
		}
	] }),
	loader: async ({ context }) => {
		if (!(await context.queryClient.ensureQueryData(cloudWorldQuery(context.userId)))?.onboardingComplete) throw redirect({ to: "/onboarding" });
		return context.queryClient.ensureQueryData(parentChatQuery(context.userId));
	},
	component: lazyRouteComponent($$splitComponentImporter, "component")
});
//#endregion
export { parentChatQuery as i, cancelParentResponse as n, loadParentChat as r, Route as t };
