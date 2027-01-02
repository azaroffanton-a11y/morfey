import { Y as redirect, _ as lazyRouteComponent, v as createFileRoute } from "../_libs/@tanstack/react-router+[...].mjs";
import { t as cloudWorldQuery } from "./cloud-world-BLd0ZBFM.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/onboarding-BKPtHklB.js
var $$splitComponentImporter = () => import("./onboarding-BsNhl2iK.mjs");
var Route = createFileRoute("/_authenticated/onboarding")({
	head: () => ({ meta: [
		{ title: "Знакомство с Морфеем — Морфей" },
		{
			name: "description",
			content: "Имя, возраст и интересы ребёнка для вашего личного сказочного мира."
		},
		{
			property: "og:title",
			content: "Знакомство с Морфеем — Морфей"
		},
		{
			property: "og:description",
			content: "Начало вашего знакомства с Морфеем."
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
		if ((await context.queryClient.ensureQueryData(cloudWorldQuery(context.userId)))?.onboardingComplete) throw redirect({ to: "/dashboard" });
	},
	component: lazyRouteComponent($$splitComponentImporter, "component")
});
//#endregion
export { Route as t };
