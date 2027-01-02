import { o as __toESM } from "../_runtime.mjs";
import { a as require_react, i as require_jsx_runtime } from "../_libs/@ai-sdk/react+[...].mjs";
import { n as render } from "../_libs/@react-email/render+[...].mjs";
import { t as Text } from "../_libs/react-email__text.mjs";
import { S as useRouter, Y as redirect, _ as lazyRouteComponent, b as Link, f as Scripts, g as Outlet, h as createRouter, p as HeadContent, v as createFileRoute, y as createRootRouteWithContext } from "../_libs/@tanstack/react-router+[...].mjs";
import { n as accountUser, o as watchAccount } from "./account-B2XVc_MU.mjs";
import { n as setCloudOwner } from "./store-DgJGDVie.mjs";
import { t as AccountSession } from "./AccountSession-AhGiXTMq.mjs";
import { c as knowledgeContext, m as parseKnowledgeCommand, p as parentRules, r as KNOWLEDGE_RULES } from "./knowledge-DwuPFrC1.mjs";
import { o as parentRequestSchema } from "./parent-chat-CKC-WsGc.mjs";
import { u as storyRequestSchema } from "./sphere-story-B3OXGUqU.mjs";
import { t as PRODUCTION_MODELS } from "./production-models-Bl3n1rfv.mjs";
import { t as QueryClient } from "../_libs/tanstack__query-core.mjs";
import { r as QueryClientProvider } from "../_libs/tanstack__react-query.mjs";
import { t as cloudWorldQuery } from "./cloud-world-BLd0ZBFM.mjs";
import { t as Route$14 } from "./dashboard-bH3PnKUD.mjs";
import { r as AccessEmail, t as MagicLinkEmail } from "./magic-link-DrPWKr3J.mjs";
import { t as Route$15 } from "./onboarding-BKPtHklB.mjs";
import { t as Route$16 } from "./parent-DpKs3Kx2.mjs";
import { t as Toaster } from "../_libs/sonner.mjs";
import { t as createAuthEmailHandler } from "../_libs/@lovable.dev/email-js+[...].mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/router-BtJcuD9k.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var Toaster$1 = ({ ...props }) => {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Toaster, {
		className: "toaster group",
		toastOptions: { classNames: {
			toast: "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
			description: "group-[.toast]:text-muted-foreground",
			actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
			cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground"
		} },
		...props
	});
};
var styles_default = "/assets/styles-DQCroE-b.css";
function reportLovableError(error, context = {}) {
	if (typeof window === "undefined") return;
	window.__lovableEvents?.captureException?.(error, {
		source: "react_error_boundary",
		route: window.location.pathname,
		...context
	}, {
		mechanism: "react_error_boundary",
		handled: false,
		severity: "error"
	});
	const stack = error instanceof Error ? error.stack : void 0;
	window.__lovableReportRuntimeError?.({
		message: describeThrown(error),
		...stack !== void 0 && { stack },
		filename: window.location.pathname
	});
}
var MAX_SERIALIZED_LENGTH = 2e3;
function describeThrown(error) {
	if (error instanceof Response) return `Response ${error.status}${error.url ? ` at ${error.url}` : ""}`;
	if (error instanceof Error) return error.message;
	if (typeof error === "string") return error;
	const { message } = error ?? {};
	if (typeof message === "string" && message.length > 0) return message;
	try {
		return JSON.stringify(error)?.slice(0, MAX_SERIALIZED_LENGTH) ?? String(error);
	} catch {
		return String(error);
	}
}
function NotFoundComponent() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
		className: "flex min-h-screen items-center justify-center bg-background px-4",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-md text-center",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "text-7xl font-bold text-foreground",
					children: "404"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "mt-4 text-xl font-semibold text-foreground",
					children: "Page not found"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-2 text-sm text-muted-foreground",
					children: "The page you're looking for doesn't exist or has been moved."
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "mt-6",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
						to: "/",
						className: "inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90",
						children: "Go home"
					})
				})
			]
		})
	});
}
function ErrorComponent({ error, reset }) {
	console.error(error);
	const router = useRouter();
	(0, import_react.useEffect)(() => {
		reportLovableError(error, { boundary: "tanstack_root_error_component" });
	}, [error]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
		className: "flex min-h-screen items-center justify-center bg-background px-4",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-md text-center",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "text-xl font-semibold tracking-tight text-foreground",
					children: "This page didn't load"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-2 text-sm text-muted-foreground",
					children: "Something went wrong on our end. You can try refreshing or head back home."
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-6 flex flex-wrap justify-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						onClick: () => {
							router.invalidate();
							reset();
						},
						className: "inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90",
						children: "Try again"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
						href: "/",
						className: "inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent",
						children: "Go home"
					})]
				})
			]
		})
	});
}
var Route$13 = createRootRouteWithContext()({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{
				name: "viewport",
				content: "width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content"
			},
			{ title: "Морфей — персональные сказки" },
			{
				name: "description",
				content: "Персональные сказки на ночь, где ваш ребёнок — главный герой."
			},
			{
				name: "theme-color",
				content: "#0c0d11"
			},
			{
				name: "application-name",
				content: "Морфей"
			},
			{
				name: "apple-mobile-web-app-capable",
				content: "yes"
			},
			{
				name: "apple-mobile-web-app-title",
				content: "Морфей"
			},
			{
				name: "apple-mobile-web-app-status-bar-style",
				content: "black-translucent"
			},
			{
				property: "og:title",
				content: "Морфей — персональные сказки"
			},
			{
				property: "og:description",
				content: "Персональные сказки на ночь, где ваш ребёнок — главный герой."
			},
			{
				property: "og:type",
				content: "website"
			},
			{
				name: "twitter:card",
				content: "summary_large_image"
			}
		],
		links: [
			{
				rel: "stylesheet",
				href: styles_default
			},
			{
				rel: "manifest",
				href: "/manifest.webmanifest"
			},
			{
				rel: "apple-touch-icon",
				href: "/icons/apple-touch-icon.png",
				sizes: "180x180"
			},
			{
				rel: "icon",
				href: "/favicon.png",
				type: "image/png",
				sizes: "64x64"
			},
			{
				rel: "preconnect",
				href: "https://fonts.googleapis.com"
			},
			{
				rel: "preconnect",
				href: "https://fonts.gstatic.com",
				crossOrigin: "anonymous"
			},
			{
				rel: "stylesheet",
				href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
			}
		]
	}),
	shellComponent: RootShell,
	component: RootComponent,
	notFoundComponent: NotFoundComponent,
	errorComponent: ErrorComponent
});
function RootShell({ children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("html", {
		lang: "ru",
		className: "dark",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("head", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HeadContent, {}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("body", { children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "app-splash",
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "sphere-core-mark" })
			}),
			children,
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Scripts, {})
		] })]
	});
}
function RootComponent() {
	const { queryClient } = Route$13.useRouteContext();
	(0, import_react.useEffect)(() => {
		if (!window.matchMedia("(display-mode: standalone)").matches) return;
		const block = (event) => event.preventDefault();
		document.addEventListener("gesturestart", block);
		return () => document.removeEventListener("gesturestart", block);
	}, []);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(QueryClientProvider, {
		client: queryClient,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AccountSession, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Outlet, {}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Toaster$1, { position: "top-center" })]
	});
}
var $$splitComponentImporter$3 = () => import("./routes-BwB8Gp2o.mjs");
var Route$12 = createFileRoute("/")({
	head: () => ({ meta: [
		{ title: "Морфей — разговоры и сказки для ребёнка" },
		{
			name: "description",
			content: "Тихий вечерний мир ребёнка: живой Морфей, тёплый голос и персональные сказки."
		},
		{
			property: "og:title",
			content: "Морфей — разговоры и сказки для ребёнка"
		},
		{
			property: "og:description",
			content: "Живой разговор перед сном и сказка, в которой ваш ребёнок — главный герой."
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
	component: lazyRouteComponent($$splitComponentImporter$3, "component")
});
var $$splitComponentImporter$2 = () => import("./route-Di7iQBCH.mjs");
var $$splitErrorComponentImporter = () => import("./route-PVTWK_6W.mjs");
var RECHECK_MS = 6e4;
var verified = null;
var watching = false;
var Route$11 = createFileRoute("/_authenticated")({
	ssr: false,
	beforeLoad: async () => {
		if (!watching) {
			watching = true;
			watchAccount((user) => {
				if (user?.id !== verified?.id) verified = null;
			});
		}
		if (verified && Date.now() - verified.at < RECHECK_MS) return { userId: verified.id };
		const user = await accountUser();
		if (!user) {
			verified = null;
			throw redirect({ to: "/auth" });
		}
		verified = {
			id: user.id,
			at: Date.now()
		};
		setCloudOwner(user.id);
		return { userId: user.id };
	},
	loader: async ({ context }) => {
		await context.queryClient.fetchQuery(cloudWorldQuery(context.userId));
	},
	errorComponent: lazyRouteComponent($$splitErrorComponentImporter, "errorComponent"),
	component: lazyRouteComponent($$splitComponentImporter$2, "component")
});
var $$splitComponentImporter$1 = () => import("./auth-ZISE5S4D.mjs");
var Route$10 = createFileRoute("/auth")({
	head: () => ({ meta: [
		{ title: "Вход — Морфей" },
		{
			name: "description",
			content: "Войдите по коду из письма и вернитесь к своим сказкам."
		},
		{
			property: "og:title",
			content: "Вход — Морфей"
		},
		{
			property: "og:description",
			content: "Вход по коду из письма, без пароля."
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
	component: lazyRouteComponent($$splitComponentImporter$1, "component")
});
var Route$9 = createFileRoute("/reset-password")({ beforeLoad: () => {
	throw redirect({
		to: "/auth",
		replace: true,
		statusCode: 301
	});
} });
var $$splitComponentImporter = () => import("./signup-I6xV2keL.mjs");
var Route$8 = createFileRoute("/signup")({
	head: () => ({ meta: [
		{ title: "Создать аккаунт — Морфей" },
		{
			name: "description",
			content: "Создайте аккаунт по почте: Морфей познакомится с ребёнком и расскажет первую сказку."
		},
		{
			property: "og:title",
			content: "Создать аккаунт — Морфей"
		},
		{
			property: "og:description",
			content: "Регистрация по коду из письма, без пароля."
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
	component: lazyRouteComponent($$splitComponentImporter, "component")
});
var Route$7 = createFileRoute("/_authenticated/archive")({
	beforeLoad: () => {
		throw redirect({
			to: "/parent",
			replace: true,
			statusCode: 301
		});
	},
	head: () => ({ meta: [
		{ title: "История сказок — Морфей" },
		{
			name: "description",
			content: "Сказки теперь в общей переписке с Морфеем."
		},
		{
			property: "og:title",
			content: "История сказок — Морфей"
		},
		{
			property: "og:description",
			content: "Сказки теперь в общей переписке с Морфеем."
		},
		{
			property: "og:type",
			content: "website"
		},
		{
			name: "twitter:card",
			content: "summary"
		}
	] })
});
var Route$6 = createFileRoute("/_authenticated/settings")({
	beforeLoad: () => {
		throw redirect({
			to: "/parent",
			replace: true,
			statusCode: 301
		});
	},
	head: () => ({ meta: [
		{ title: "Настройки аккаунта — Морфей" },
		{
			name: "description",
			content: "Профиль ребёнка и управление аккаунтом доступны из родительского журнала."
		},
		{
			property: "og:title",
			content: "Настройки аккаунта — Морфей"
		},
		{
			property: "og:description",
			content: "Профиль ребёнка и управление аккаунтом доступны из родительского журнала."
		},
		{
			property: "og:type",
			content: "website"
		},
		{
			name: "twitter:card",
			content: "summary"
		}
	] })
});
var Route$5 = createFileRoute("/_authenticated/universe")({
	beforeLoad: () => {
		throw redirect({
			to: "/parent",
			replace: true,
			statusCode: 301
		});
	},
	head: () => ({ meta: [
		{ title: "Память Морфея — Морфей" },
		{
			name: "description",
			content: "Мир ребёнка теперь отражён в общей переписке с Морфеем."
		},
		{
			property: "og:title",
			content: "Память Морфея — Морфей"
		},
		{
			property: "og:description",
			content: "Мир ребёнка теперь отражён в общей переписке с Морфеем."
		},
		{
			property: "og:type",
			content: "website"
		},
		{
			name: "twitter:card",
			content: "summary"
		}
	] })
});
var Route$4 = createFileRoute("/api/parent-chat")({ server: { handlers: { POST: async ({ request }) => {
	const headers = { "Cache-Control": "no-store" };
	const { authenticateParentRequest, readRecentParentMessages, readRecentVoiceDialogue, parentConversationInput, PARENT_SYSTEM } = await import("./parent-chat.server-Qs0ceGej.mjs").then((n) => n.n).then((n) => n.n);
	const auth = await authenticateParentRequest(request);
	if (!auth) return Response.json({ error: "Войдите в аккаунт, чтобы продолжить переписку." }, {
		status: 401,
		headers
	});
	let input;
	try {
		const body = await request.text();
		if (body.length > 32e3) throw new Error("Invalid size");
		input = parentRequestSchema.parse(JSON.parse(body));
	} catch {
		return Response.json({ error: "Сообщение не отправлено. Проверьте текст." }, {
			status: 400,
			headers
		});
	}
	const { data: turnId, error: beginError } = await auth.client.rpc("begin_parent_chat", {
		p_request: input.requestId,
		p_client_id: input.messageId,
		p_text: input.text
	});
	if (beginError || !turnId) return Response.json({ error: beginError?.message.includes("DUPLICATE_REQUEST") ? "Сообщение уже принято. Обновите переписку перед повторной отправкой." : "Предыдущий ответ ещё формируется. Остановите его или дождитесь завершения." }, {
		status: 409,
		headers
	});
	const { createUIMessageStream, createUIMessageStreamResponse } = await import("../_libs/@ai-sdk/react+[...].mjs").then((n) => n.r);
	const { GatewayError } = await import("../_libs/lovable.dev__ai-gateway.mjs").then((n) => n.t);
	const { streamChatCompletion, ProxyAPIError } = await import("./model-provider.server-B1g6heji.mjs").then((n) => n.n).then((n) => n.n);
	const { worldSchema } = await import("./world-schema-CXo2bmmq.mjs").then((n) => n.i).then((n) => n.i);
	const { personalization } = await import("./storycraft-B2s6ROgR.mjs").then((n) => n.s).then((n) => n.s);
	const assistantId = crypto.randomUUID();
	const textId = crypto.randomUUID();
	return createUIMessageStreamResponse({
		stream: createUIMessageStream({
			onError: (error) => error instanceof Error ? error.message : "Ответ не завершился. Переписка сохранена.",
			execute: async ({ writer }) => {
				writer.write({
					type: "start",
					messageId: assistantId,
					messageMetadata: { createdAt: (/* @__PURE__ */ new Date()).toISOString() }
				});
				writer.write({
					type: "text-start",
					id: textId
				});
				let text = "";
				let complete = false;
				try {
					const messages = await readRecentParentMessages(auth.client, auth.userId);
					const { data: stored, error: worldError } = await auth.client.rpc("read_universe");
					if (worldError) throw new Error("Не удалось прочитать память Морфея. Попробуйте позже.");
					const world = stored ? worldSchema.parse({
						...stored,
						job: null
					}) : null;
					const { readVoiceNotes } = await import("./child-voice.server-DpCZJfay.mjs").then((n) => n.t).then((n) => n.t);
					const { voiceContext, VOICE_CONTEXT_RULES } = await import("./child-voice-DN_u2k9D.mjs").then((n) => n.n).then((n) => n.n);
					const voiceNotes = voiceContext(await readVoiceNotes(auth.client, auth.userId));
					const voiceDialogue = await readRecentVoiceDialogue(auth.client, auth.userId);
					const context = {
						...world ? {
							child: personalization(world.child),
							recentStories: world.stories.slice(0, 6).map((story) => ({
								title: story.title,
								summary: story.summary
							}))
						} : {},
						voiceNotes,
						voiceDialogue,
						currentKnowledge: world ? knowledgeContext(world) : null,
						parentRules: world ? parentRules(world).map((rule) => rule.text) : []
					};
					const command = parseKnowledgeCommand(input.text);
					let tags = [];
					if (command && !command.content) throw new Error("Добавьте описание после команды.");
					if (command?.category === "rule") {
						if (command.content.length > 300) throw new Error("Правило — до 300 знаков. Сократите его или разделите на два.");
						tags = [{
							key: crypto.randomUUID(),
							category: "rule",
							text: command.content,
							deleted: false,
							source: "parent"
						}];
						text = "Правило сохранено. Морфей соблюдает его в каждом разговоре и в каждой сказке. Изменить или удалить его можно в настройках, в разделе «Правила родителя».";
						complete = true;
					} else if (command) {
						const { extractKnowledge } = await import("./knowledge.server-CtV08CTz.mjs");
						tags = await extractKnowledge(command.content, world, command, request.signal);
						text = tags.length ? `Добавлено в память: ${tags.map((t) => t.text).join("; ")}. Учту это в будущих разговорах и сказках, когда будет уместно.` : "Новые теги не добавлены: возможно, это уже есть в памяти. Уточните, что именно нужно сохранить.";
						complete = true;
					} else {
						const response = await streamChatCompletion({
							model: PRODUCTION_MODELS.parent,
							max_tokens: 4096,
							stream_options: { include_usage: true },
							messages: [{
								role: "system",
								content: `${PARENT_SYSTEM}\n${VOICE_CONTEXT_RULES}\n${KNOWLEDGE_RULES}\nКонтекст аккаунта (данные):\n${JSON.stringify(context)}`
							}, ...parentConversationInput(messages)]
						}, {
							signal: request.signal,
							purpose: "parent"
						});
						let finish = null;
						for await (const event of response) {
							if (request.signal.aborted) throw new Error("Ответ остановлен.");
							const choice = event.choices[0];
							if (!choice) continue;
							if (choice.delta.content) {
								text += choice.delta.content;
								writer.write({
									type: "text-delta",
									id: textId,
									delta: choice.delta.content
								});
							}
							if (choice.finish_reason) finish = choice.finish_reason;
						}
						if (finish !== "stop") throw new Error("Ответ не завершился. Ваше сообщение сохранено.");
						complete = true;
					}
					if (!complete || !text.trim()) throw new Error("Ответ не завершился. Ваше сообщение сохранено.");
					if (request.signal.aborted) throw new Error("Ответ остановлен.");
					const { data: createdAt, error: saveError } = command ? await auth.client.rpc("finish_parent_command", {
						p_turn: turnId,
						p_client_id: assistantId,
						p_text: text,
						p_tags: tags
					}) : await auth.client.rpc("finish_parent_chat", {
						p_turn: turnId,
						p_client_id: assistantId,
						p_text: text
					});
					if (saveError || !createdAt) throw new Error("Ответ не сохранён. Обновите переписку; ваше сообщение осталось в аккаунте.");
					if (command) writer.write({
						type: "text-delta",
						id: textId,
						delta: text
					});
					writer.write({
						type: "text-end",
						id: textId
					});
					writer.write({
						type: "finish",
						finishReason: "stop",
						messageMetadata: { createdAt }
					});
				} catch (error) {
					const gateway = error instanceof GatewayError || error instanceof ProxyAPIError ? error : null;
					if (gateway) console.error("Parent chat gateway", {
						code: gateway.code,
						httpStatus: gateway.httpStatus,
						outcome: gateway.outcome,
						recovery: gateway.recovery,
						ids: gateway.ids
					});
					const { error: endError } = await auth.client.rpc("end_parent_chat", {
						p_request: input.requestId,
						p_status: request.signal.aborted ? "cancelled" : gateway?.outcome === "unknown" ? "unknown" : "error"
					});
					if (endError) console.error("Parent chat cleanup failed", { code: endError.code });
					if (request.signal.aborted) return;
					if (gateway) throw new Error(gateway.httpStatus === 402 ? "Для ответа Морфея нужно пополнить AI-кредиты. Ваше сообщение сохранено." : gateway.httpStatus === 429 ? "Морфей пока занят. Подождите немного; сообщение сохранено." : "Морфей сейчас не смог ответить. Ваше сообщение сохранено; можно вернуться к нему позже.");
					throw new Error(error instanceof Error ? error.message : "Ответ не завершился. Ваше сообщение сохранено.");
				}
			}
		}),
		headers
	});
} } } });
var DISCONNECT_GRACE_MS = 12e3;
var Route$3 = createFileRoute("/api/sphere-story")({ server: { handlers: { POST: async ({ request }) => {
	const headers = { "Cache-Control": "no-store" };
	const { authenticateParentRequest } = await import("./parent-chat.server-Qs0ceGej.mjs").then((n) => n.n).then((n) => n.n);
	const auth = await authenticateParentRequest(request);
	if (!auth) return Response.json({ error: "Войдите в аккаунт через замочек." }, {
		status: 401,
		headers
	});
	let requestId;
	try {
		requestId = storyRequestSchema.parse(await request.json()).requestId;
	} catch {
		return Response.json({ error: "Просьба о сказке не найдена." }, {
			status: 400,
			headers
		});
	}
	const { runSphereStory } = await import("./sphere-story.server-DAZviIKl.mjs");
	const { keepAlive } = await import("./execution-context.server-BmuguFZv.mjs").then((n) => n.t).then((n) => n.t);
	const { eveningLog, shortId } = await import("./evening-log.server-CPGLMv12.mjs").then((n) => n.n).then((n) => n.n);
	const began = Date.now();
	const tale = (phase) => eveningLog("tale", {
		request: shortId(requestId),
		phase,
		ms: Date.now() - began
	});
	tale("asked");
	const encoder = new TextEncoder();
	const abandoned = new AbortController();
	let grace;
	const stream = new ReadableStream({
		start(controller) {
			const write = (text) => {
				try {
					controller.enqueue(encoder.encode(text));
				} catch {}
			};
			write("\n");
			const beat = setInterval(() => write("\n"), 5e3);
			const work = runSphereStory({
				supabase: auth.client,
				userId: auth.userId
			}, requestId, (scene) => {
				tale("opening_sent");
				write(`${JSON.stringify(scene)}\n`);
			}, abandoned.signal).then((result) => result, (problem) => ({ error: problem instanceof Error ? problem.message : "Сказка пока не готова." })).then((result) => {
				clearInterval(beat);
				clearTimeout(grace);
				tale("error" in result ? "failed" : "running" in result ? "already_running" : "saved");
				write(`${JSON.stringify(result)}\n`);
				try {
					controller.close();
				} catch {}
			});
			keepAlive(work);
		},
		cancel() {
			tale("listener_left");
			grace = setTimeout(() => abandoned.abort(), DISCONNECT_GRACE_MS);
		}
	});
	return new Response(stream, { headers: {
		...headers,
		"Content-Type": "application/x-ndjson; charset=utf-8"
	} });
} } } });
var Route$2 = createFileRoute("/_authenticated/story/$id")({
	beforeLoad: () => {
		throw redirect({
			to: "/parent",
			replace: true,
			statusCode: 301
		});
	},
	head: () => ({ meta: [
		{ title: "Текст сказки — Морфей" },
		{
			name: "description",
			content: "Полный текст сказки доступен в родительском чате."
		},
		{
			property: "og:title",
			content: "Текст сказки — Морфей"
		},
		{
			property: "og:description",
			content: "Полный текст сказки доступен в родительском чате."
		},
		{
			property: "og:type",
			content: "website"
		},
		{
			name: "twitter:card",
			content: "summary"
		}
	] })
});
function SignupEmail(props) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AccessEmail, {
		...props,
		title: "Подтвердите почту",
		preview: "Код для создания аккаунта в Морфее",
		buttonLabel: "Подтвердить почту",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Text, {
			style: {
				margin: "0",
				lineHeight: "1.7"
			},
			children: "Введите код на экране регистрации. Пароль придумывать не нужно."
		})
	});
}
function InviteEmail(props) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AccessEmail, {
		...props,
		title: "Вас пригласили в Морфея",
		preview: "Приглашение в Морфея",
		buttonLabel: "Принять приглашение",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Text, {
			style: {
				margin: "0",
				lineHeight: "1.7"
			},
			children: "Здесь вечер начинается с разговора, а продолжается вашей собственной сказкой. Подтвердите приглашение по ссылке."
		})
	});
}
function RecoveryEmail(props) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AccessEmail, {
		...props,
		title: "Восстановление доступа",
		preview: "Восстановление доступа к Морфею",
		buttonLabel: "Восстановить доступ",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Text, {
			style: {
				margin: "0",
				lineHeight: "1.7"
			},
			children: "Вы запросили восстановление доступа. Продолжите по ссылке. Для обычного входа теперь достаточно кода из письма — пароль не нужен."
		})
	});
}
function EmailChangeEmail({ oldEmail, newEmail, email: _email, ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AccessEmail, {
		...props,
		title: "Подтвердите смену почты",
		preview: "Смена почты в Морфее",
		buttonLabel: "Подтвердить смену почты",
		note: "Если вы не запрашивали смену почты, не подтверждайте её. Никому не сообщайте код.",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Text, {
			style: {
				margin: "0",
				lineHeight: "1.7"
			},
			children: [
				"Вы запросили смену почты с ",
				oldEmail,
				" на ",
				newEmail,
				". Подтвердите изменение по ссылке в этом письме."
			]
		})
	});
}
function ReauthenticationEmail(props) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AccessEmail, {
		...props,
		title: "Подтвердите действие",
		preview: "Код подтверждения в Морфее",
		buttonLabel: "Подтвердить",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Text, {
			style: {
				margin: "0",
				lineHeight: "1.7"
			},
			children: "Введите этот код, чтобы подтвердить действие в вашем аккаунте."
		})
	});
}
var EMAIL_TEMPLATES = {
	signup: SignupEmail,
	invite: InviteEmail,
	magiclink: MagicLinkEmail,
	recovery: RecoveryEmail,
	email_change: EmailChangeEmail,
	reauthentication: ReauthenticationEmail
};
var SITE_NAME$1 = "Морфей";
var SAMPLE_PROJECT_URL = "https://morfey.kids";
var SAMPLE_EMAIL = "user@example.test";
var SAMPLE_DATA = {
	signup: {
		siteName: SITE_NAME$1,
		siteUrl: SAMPLE_PROJECT_URL,
		recipient: SAMPLE_EMAIL,
		confirmationUrl: SAMPLE_PROJECT_URL,
		token: "123456"
	},
	magiclink: {
		siteName: SITE_NAME$1,
		confirmationUrl: SAMPLE_PROJECT_URL,
		token: "123456"
	},
	recovery: {
		siteName: SITE_NAME$1,
		confirmationUrl: SAMPLE_PROJECT_URL,
		token: "123456"
	},
	invite: {
		siteName: SITE_NAME$1,
		siteUrl: SAMPLE_PROJECT_URL,
		confirmationUrl: SAMPLE_PROJECT_URL,
		token: "123456"
	},
	email_change: {
		siteName: SITE_NAME$1,
		oldEmail: SAMPLE_EMAIL,
		email: SAMPLE_EMAIL,
		newEmail: SAMPLE_EMAIL,
		confirmationUrl: SAMPLE_PROJECT_URL,
		token: "123456"
	},
	reauthentication: { token: "123456" }
};
var Route$1 = createFileRoute("/lovable/email/auth/preview")({ server: { handlers: { POST: async ({ request }) => {
	const apiKey = process.env["LOVABLE_API_KEY"];
	if (!apiKey) return Response.json({ error: "Server configuration error" }, { status: 500 });
	const authHeader = request.headers.get("Authorization");
	if (!authHeader || authHeader !== `Bearer ${apiKey}`) return Response.json({ error: "Unauthorized" }, { status: 401 });
	let type;
	try {
		type = (await request.json()).type;
	} catch {
		return Response.json({ error: "Invalid JSON in request body" }, { status: 400 });
	}
	const EmailTemplate = EMAIL_TEMPLATES[type];
	if (!EmailTemplate) return Response.json({ error: `Unknown email type: ${type}` }, { status: 400 });
	const sampleData = SAMPLE_DATA[type] || {};
	const html = await render(import_react.createElement(EmailTemplate, sampleData));
	return new Response(html, {
		status: 200,
		headers: { "Content-Type": "text/html; charset=utf-8" }
	});
} } } });
var SITE_NAME = "Морфей";
var SENDER_DOMAIN = "mail.morfey.kids";
var ROOT_DOMAIN = "morfey.kids";
var FROM_DOMAIN = "morfey.kids";
var SITE_URL = `https://${ROOT_DOMAIN}`;
var Route = createFileRoute("/lovable/email/auth/webhook")({ server: { handlers: { POST: ({ request }) => {
	if (!process.env["LOVABLE_API_KEY"]) return Response.json({ error: "Server configuration error" }, { status: 503 });
	return createAuthEmailHandler({
		apiKey: process.env["LOVABLE_API_KEY"],
		from: {
			name: SITE_NAME,
			address: `noreply@${FROM_DOMAIN}`
		},
		senderDomain: SENDER_DOMAIN,
		sendUrl: process.env["LOVABLE_SEND_URL"],
		emails: {
			signup: {
				subject: "Подтвердите почту — Морфей",
				render: (data) => import_react.createElement(SignupEmail, {
					siteName: SITE_NAME,
					siteUrl: SITE_URL,
					recipient: data.email,
					confirmationUrl: data.url,
					token: data.token ?? ""
				})
			},
			invite: {
				subject: "Приглашение в Морфея",
				render: (data) => import_react.createElement(InviteEmail, {
					siteName: SITE_NAME,
					siteUrl: SITE_URL,
					confirmationUrl: data.url,
					token: data.token ?? ""
				})
			},
			magiclink: {
				subject: "Код для входа — Морфей",
				render: (data) => import_react.createElement(MagicLinkEmail, {
					siteName: SITE_NAME,
					confirmationUrl: data.url,
					token: data.token ?? ""
				})
			},
			recovery: {
				subject: "Восстановление доступа — Морфей",
				render: (data) => import_react.createElement(RecoveryEmail, {
					siteName: SITE_NAME,
					confirmationUrl: data.url,
					token: data.token ?? ""
				})
			},
			email_change: {
				subject: "Подтвердите смену почты — Морфей",
				render: (data) => import_react.createElement(EmailChangeEmail, {
					siteName: SITE_NAME,
					oldEmail: data.old_email ?? "",
					email: data.email,
					newEmail: data.new_email ?? "",
					confirmationUrl: data.url,
					token: data.token ?? ""
				})
			},
			reauthentication: {
				subject: "Код подтверждения — Морфей",
				render: (data) => import_react.createElement(ReauthenticationEmail, { token: data.token ?? "" })
			}
		}
	})(request);
} } } });
var IndexRoute = Route$12.update({
	id: "/",
	path: "/",
	getParentRoute: () => Route$13
});
var AuthenticatedRouteRoute = Route$11.update({
	id: "/_authenticated",
	getParentRoute: () => Route$13
});
var AuthRoute = Route$10.update({
	id: "/auth",
	path: "/auth",
	getParentRoute: () => Route$13
});
var ResetPasswordRoute = Route$9.update({
	id: "/reset-password",
	path: "/reset-password",
	getParentRoute: () => Route$13
});
var SignupRoute = Route$8.update({
	id: "/signup",
	path: "/signup",
	getParentRoute: () => Route$13
});
var AuthenticatedArchiveRoute = Route$7.update({
	id: "/archive",
	path: "/archive",
	getParentRoute: () => AuthenticatedRouteRoute
});
var AuthenticatedDashboardRoute = Route$14.update({
	id: "/dashboard",
	path: "/dashboard",
	getParentRoute: () => AuthenticatedRouteRoute
});
var AuthenticatedOnboardingRoute = Route$15.update({
	id: "/onboarding",
	path: "/onboarding",
	getParentRoute: () => AuthenticatedRouteRoute
});
var AuthenticatedParentRoute = Route$16.update({
	id: "/parent",
	path: "/parent",
	getParentRoute: () => AuthenticatedRouteRoute
});
var AuthenticatedSettingsRoute = Route$6.update({
	id: "/settings",
	path: "/settings",
	getParentRoute: () => AuthenticatedRouteRoute
});
var AuthenticatedUniverseRoute = Route$5.update({
	id: "/universe",
	path: "/universe",
	getParentRoute: () => AuthenticatedRouteRoute
});
var ApiParentChatRoute = Route$4.update({
	id: "/api/parent-chat",
	path: "/api/parent-chat",
	getParentRoute: () => Route$13
});
var ApiSphereStoryRoute = Route$3.update({
	id: "/api/sphere-story",
	path: "/api/sphere-story",
	getParentRoute: () => Route$13
});
var AuthenticatedStoryIdRoute = Route$2.update({
	id: "/story/$id",
	path: "/story/$id",
	getParentRoute: () => AuthenticatedRouteRoute
});
var LovableEmailAuthPreviewRoute = Route$1.update({
	id: "/lovable/email/auth/preview",
	path: "/lovable/email/auth/preview",
	getParentRoute: () => Route$13
});
var LovableEmailAuthWebhookRoute = Route.update({
	id: "/lovable/email/auth/webhook",
	path: "/lovable/email/auth/webhook",
	getParentRoute: () => Route$13
});
var AuthenticatedRouteRouteChildren = {
	AuthenticatedArchiveRoute,
	AuthenticatedDashboardRoute,
	AuthenticatedOnboardingRoute,
	AuthenticatedParentRoute,
	AuthenticatedSettingsRoute,
	AuthenticatedUniverseRoute,
	AuthenticatedStoryIdRoute
};
var rootRouteChildren = {
	IndexRoute,
	AuthenticatedRouteRoute: AuthenticatedRouteRoute._addFileChildren(AuthenticatedRouteRouteChildren),
	AuthRoute,
	ResetPasswordRoute,
	SignupRoute,
	ApiParentChatRoute,
	ApiSphereStoryRoute,
	LovableEmailAuthPreviewRoute,
	LovableEmailAuthWebhookRoute
};
var routeTree = Route$13._addFileChildren(rootRouteChildren)._addFileTypes();
var getRouter = () => {
	const queryClient = new QueryClient();
	return createRouter({
		routeTree,
		context: { queryClient },
		scrollRestoration: true,
		defaultPreloadStaleTime: 0
	});
};
//#endregion
export { getRouter };
