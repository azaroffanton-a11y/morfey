import { o as __toESM } from "../_runtime.mjs";
import { a as require_react, i as require_jsx_runtime } from "../_libs/@ai-sdk/react+[...].mjs";
import { b as Link, x as useNavigate } from "../_libs/@tanstack/react-router+[...].mjs";
import { n as useAccount } from "./AccountSession-AhGiXTMq.mjs";
import { t as useReducedMotion } from "../_libs/framer-motion+[...].mjs";
import { t as useEmblaCarousel } from "../_libs/embla-carousel-react+[...].mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/routes-BwB8Gp2o.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var features = [
	{
		id: "stories",
		art: "/assets/auth-feature-stories-ilaUZcpV.webp",
		title: "Сказки каждый вечер",
		text: "Качественные сказки каждый день по лучшим сценарным канонам Pixar и Disney: глубокая персонализация через интересы ребёнка, достоверность через факты из его жизни и живая озвучка всех сцен со звуками и музыкой."
	},
	{
		id: "dialogue",
		art: "/assets/auth-feature-dialogue-D1qV3I6Z.webp",
		title: "Живой разговор",
		text: "Морфей разговаривает с ребёнком, узнаёт его самые заветные желания и мечты и вплетает их в сказки, которых он по-настоящему ждёт каждый вечер."
	},
	{
		id: "parent",
		art: "/assets/auth-feature-parent-CJwOazd8.webp",
		title: "Родительский контроль",
		text: "Вы видите все беседы и сказки и сами управляете волшебным миром ребёнка: задаёте направление сказки и её главные события, которые переплетаются с его настоящей жизнью."
	}
];
var sparks = [
	0,
	1,
	2,
	3,
	4
];
/** Swipeable feature slides with dots; the visitor turns them, nothing advances on a timer. */
function AuthFeatures() {
	const reduced = useReducedMotion();
	const [viewport, carousel] = useEmblaCarousel({
		align: "center",
		watchDrag: true
	});
	const [active, setActive] = (0, import_react.useState)(0);
	(0, import_react.useEffect)(() => {
		if (!carousel) return;
		const select = () => setActive(carousel.selectedScrollSnap());
		select();
		carousel.on("select", select);
		carousel.on("reInit", select);
		return () => {
			carousel.off("select", select);
			carousel.off("reInit", select);
		};
	}, [carousel]);
	function show(index) {
		carousel?.scrollTo(index, Boolean(reduced));
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "auth-features",
		"aria-label": "Возможности",
		"aria-roledescription": "карусель",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			ref: viewport,
			className: "auth-features-viewport",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "auth-features-track",
				children: features.map((feature, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
					className: "auth-feature",
					"aria-roledescription": "слайд",
					"aria-label": `${index + 1} из ${features.length}`,
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: `auth-art auth-art-${feature.id}`,
							"aria-hidden": "true",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "auth-art-halo" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
									src: feature.art,
									alt: "",
									width: 640,
									height: 640,
									loading: index === 0 ? "eager" : "lazy",
									fetchPriority: index === 0 ? "high" : "low",
									draggable: false
								}),
								feature.id === "dialogue" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "auth-art-orb" }),
								sparks.map((spark) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "auth-art-spark" }, spark))
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "journal-section-title",
							children: feature.title
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "journal-section-note",
							children: feature.text
						})
					]
				}, feature.id))
			})
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "auth-features-dots",
			children: features.map((feature, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: "auth-features-dot",
				"aria-label": `Показать: ${feature.title}`,
				"aria-current": index === active ? "true" : void 0,
				onClick: () => show(index),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {})
			}, feature.id))
		})]
	});
}
/** A guest's first screen: the name, what the service does, and the two ways in. */
function Welcome({ pending }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
		className: "auth-screen welcome-screen",
		"data-pending": pending,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "auth-inner",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("header", {
					className: "welcome-brand",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "welcome-name",
						children: "Морфей"
					})
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "welcome-gallery",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AuthFeatures, {})
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("nav", {
					className: "welcome-actions",
					"aria-label": "Вход в сервис",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
						to: "/signup",
						className: "auth-submit",
						children: "Создать аккаунт"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
						to: "/auth",
						className: "auth-submit auth-submit-quiet",
						children: "Войти"
					})]
				})
			]
		})
	});
}
function Entry() {
	const { user, ready } = useAccount();
	const navigate = useNavigate();
	(0, import_react.useEffect)(() => {
		if (ready && user) navigate({
			to: "/dashboard",
			replace: true
		});
	}, [
		ready,
		user,
		navigate
	]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Welcome, { pending: !ready || !!user });
}
//#endregion
export { Entry as component };
