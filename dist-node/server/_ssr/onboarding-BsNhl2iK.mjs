import { o as __toESM } from "../_runtime.mjs";
import { a as require_react, i as require_jsx_runtime } from "../_libs/@ai-sdk/react+[...].mjs";
import { x as useNavigate } from "../_libs/@tanstack/react-router+[...].mjs";
import { t as Input } from "./input-B8Q2ztVi.mjs";
import { r as AnimatePresence, t as useReducedMotion } from "../_libs/framer-motion+[...].mjs";
import { t as motion } from "../_libs/motion.mjs";
import { l as Plus, t as X, u as Minus, x as Check } from "../_libs/lucide-react.mjs";
import { a as DialogPortal, i as DialogDescription, n as DialogClose, o as DialogTitle, r as DialogContent, t as Dialog } from "../_libs/@radix-ui/react-dialog+[...].mjs";
import { n as useServerFn, t as Button } from "./button-DORkgfuV.mjs";
import { i as useQueryClient } from "../_libs/tanstack__react-query.mjs";
import { t as cloudWorldQuery } from "./cloud-world-BLd0ZBFM.mjs";
import { t as Route } from "./onboarding-BKPtHklB.mjs";
import { a as useKeyboardArea, r as completeIntroduction, t as TagLabel } from "./use-keyboard-area-DfUVWXH4.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/onboarding-BsNhl2iK.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var interests = [
	"Космос",
	"Динозавры",
	"Машинки",
	"Изобретения",
	"Волшебные существа",
	"Лесные зверята",
	"Морские глубины",
	"Конструкторы",
	"Сказки",
	"Супергерои",
	"Рисование",
	"Музыка"
];
function Introduction() {
	const { userId: owner } = Route.useRouteContext();
	const [step, setStep] = (0, import_react.useState)(0);
	const [name, setName] = (0, import_react.useState)("");
	const [age, setAge] = (0, import_react.useState)("");
	const [selected, setSelected] = (0, import_react.useState)([]);
	const [custom, setCustom] = (0, import_react.useState)("");
	const [customOpen, setCustomOpen] = (0, import_react.useState)(false);
	const keyboardArea = useKeyboardArea();
	const [busy, setBusy] = (0, import_react.useState)(false);
	const [error, setError] = (0, import_react.useState)("");
	const reduced = useReducedMotion();
	const save = useServerFn(completeIntroduction);
	const query = useQueryClient();
	const navigate = useNavigate();
	const validAge = Number.isInteger(Number(age)) && Number(age) >= 2 && Number(age) <= 12;
	const validProfile = Boolean(name.trim()) && validAge;
	const spring = reduced ? { duration: 0 } : {
		type: "spring",
		stiffness: 260,
		damping: 30
	};
	function toggle(value) {
		setSelected((s) => s.includes(value) ? s.filter((t) => t !== value) : s.length < 30 ? [...s, value] : s);
		navigator.vibrate?.(10);
	}
	function addCustom() {
		if (custom.trim() && selected.length < 30) {
			setSelected((s) => [.../* @__PURE__ */ new Set([...s, custom.trim()])]);
			setCustom("");
			setCustomOpen(false);
		}
	}
	async function finish() {
		if (busy || !validProfile) return;
		setBusy(true);
		setError("");
		try {
			await save({ data: {
				name: name.trim(),
				age: Number(age),
				interests: [.../* @__PURE__ */ new Set([...selected, ...custom.trim() ? [custom.trim()] : []])]
			} });
			await query.fetchQuery(cloudWorldQuery(owner));
			await navigate({
				to: "/dashboard",
				replace: true
			});
		} catch (e) {
			setError(e instanceof Error ? e.message : "Не удалось сохранить знакомство.");
		} finally {
			setBusy(false);
		}
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "intro-screen auth-screen",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "intro-inner",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
					className: "intro-header",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						variant: "sphere",
						size: "icon",
						className: "parent-header-button",
						"aria-label": "Назад",
						title: "Назад",
						disabled: busy,
						onClick: () => {
							setError("");
							if (step) setStep(0);
							else navigate({ to: "/auth" });
						},
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, {})
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "intro-progress",
						role: "progressbar",
						"aria-label": "Знакомство",
						"aria-valuemin": 0,
						"aria-valuemax": 2,
						"aria-valuenow": step + 1,
						children: [0, 1].map((index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { "data-active": index === step ? "" : void 0 }, index))
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "sr-only",
					children: "Знакомство с Морфеем"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AnimatePresence, {
					mode: "wait",
					initial: false,
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(motion.section, {
						className: "intro-body",
						initial: {
							opacity: 0,
							y: reduced ? 0 : 16
						},
						animate: {
							opacity: 1,
							y: 0
						},
						exit: {
							opacity: 0,
							y: reduced ? 0 : -12
						},
						transition: spring,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "intro-title",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "journal-section-title",
								children: step === 0 ? "Ваш ребёнок" : "Интересы"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "journal-section-note",
								children: step === 0 ? "Имя сделает общение личным, а возраст поможет Морфею подобрать понятные и увлекательные сказки." : `Что любит ${name.trim()}? Первые темы для сказок — дальше Морфей узнает больше в беседах, а вы сможете дополнить их в чате.`
							})]
						}), step === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
							id: "intro-form",
							className: "intro-fields auth-form",
							noValidate: true,
							onSubmit: (e) => {
								e.preventDefault();
								if (validProfile) {
									setError("");
									setStep(1);
								}
							},
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Input, {
									placeholder: "Имя ребёнка",
									"aria-label": "Имя ребёнка",
									value: name,
									onChange: (e) => setName(e.target.value),
									maxLength: 30,
									autoComplete: "off",
									required: true
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "intro-age-field",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
											variant: "sphere",
											size: "icon",
											type: "button",
											"aria-label": "Уменьшить возраст",
											title: "Уменьшить возраст",
											disabled: !validAge || Number(age) <= 2,
											onClick: () => {
												setAge(String(Number(age) - 1));
												setError("");
											},
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, {})
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Input, {
											type: "number",
											inputMode: "numeric",
											placeholder: "Возраст",
											"aria-label": "Возраст ребёнка",
											"aria-describedby": "intro-age-note",
											value: age,
											onChange: (e) => {
												setAge(e.target.value);
												setError("");
											},
											onBlur: () => {
												if (age && !validAge) setError("Укажите возраст от 2 до 12 лет, целым числом.");
											},
											min: 2,
											max: 12,
											required: true
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
											variant: "sphere",
											size: "icon",
											type: "button",
											"aria-label": "Увеличить возраст",
											title: "Увеличить возраст",
											disabled: Boolean(age) && (!validAge || Number(age) >= 12),
											onClick: () => {
												setAge(String(age ? Number(age) + 1 : 2));
												setError("");
											},
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, {})
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									id: "intro-age-note",
									className: "intro-field-note",
									children: "От 2 до 12 лет"
								})
							]
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "intro-interests edge-fade no-scrollbar",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "interest-cloud",
								children: [[...interests, ...selected.filter((i) => !interests.includes(i))].map((value) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(motion.div, {
									layout: true,
									transition: spring,
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
										variant: "sphere",
										className: "memory-tag memory-tag-interest interest-tag",
										"aria-pressed": selected.includes(value),
										title: value,
										onClick: () => toggle(value),
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TagLabel, { text: value })
									})
								}, value)), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
									variant: "sphere",
									className: "memory-tag memory-tag-interest",
									disabled: selected.length >= 30,
									onClick: () => setCustomOpen((v) => !v),
									"aria-expanded": customOpen,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, {}), "Свой интерес"]
								})]
							})
						})]
					}, step)
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("footer", {
					className: "intro-footer",
					children: [error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						role: "alert",
						className: "form-error",
						children: error
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						variant: "sphere",
						className: "auth-submit",
						type: step === 0 ? "submit" : "button",
						form: step === 0 ? "intro-form" : void 0,
						disabled: busy || !validProfile,
						onClick: step === 1 ? () => void finish() : void 0,
						children: busy ? "Сохраняю…" : step === 0 ? "Продолжить" : "Познакомиться с Морфеем"
					})]
				})
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Dialog, {
			open: customOpen,
			onOpenChange: (open) => {
				setCustomOpen(open);
				if (!open) setCustom("");
			},
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AnimatePresence, { children: customOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogPortal, {
				forceMount: true,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogContent, {
					forceMount: true,
					asChild: true,
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(motion.div, {
						ref: keyboardArea,
						className: "memory-edit intro-custom-editor",
						initial: { opacity: 0 },
						animate: { opacity: 1 },
						exit: { opacity: 0 },
						transition: { duration: reduced ? 0 : .22 },
						onClick: (event) => {
							if (event.target === event.currentTarget) {
								setCustomOpen(false);
								setCustom("");
							}
						},
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogClose, {
							asChild: true,
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
								variant: "sphere",
								size: "icon",
								className: "parent-header-button intro-editor-close",
								"aria-label": "Закрыть",
								title: "Закрыть",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, {})
							})
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
							className: "memory-edit-form",
							onSubmit: (event) => {
								event.preventDefault();
								addCustom();
							},
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogTitle, {
									className: "sr-only",
									children: "Свой интерес"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogDescription, {
									className: "sr-only",
									children: "Добавить интерес ребёнка"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "memory-edit-field",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
										placeholder: "Свой интерес",
										"aria-label": "Свой интерес",
										maxLength: 100,
										rows: 1,
										value: custom,
										onChange: (event) => setCustom(event.target.value),
										onKeyDown: (event) => {
											if (event.key === "Enter" && !event.shiftKey) {
												event.preventDefault();
												addCustom();
											}
										}
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
										variant: "sphere",
										className: "parent-submit",
										size: "icon",
										type: "submit",
										disabled: !custom.trim(),
										"aria-label": "Добавить свой интерес",
										title: "Добавить свой интерес",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, {})
									})]
								})
							]
						})]
					})
				})
			}) })
		})]
	});
}
//#endregion
export { Introduction as component };
