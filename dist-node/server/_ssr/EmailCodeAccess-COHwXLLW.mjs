import { o as __toESM } from "../_runtime.mjs";
import { a as require_react, i as require_jsx_runtime } from "../_libs/@ai-sdk/react+[...].mjs";
import { b as Link, x as useNavigate } from "../_libs/@tanstack/react-router+[...].mjs";
import { i as sendAccessCode, r as confirmAccess } from "./account-B2XVc_MU.mjs";
import { n as useAccount } from "./AccountSession-AhGiXTMq.mjs";
import { t as Input } from "./input-B8Q2ztVi.mjs";
import { r as AnimatePresence, t as useReducedMotion } from "../_libs/framer-motion+[...].mjs";
import { t as motion } from "../_libs/motion.mjs";
import { w as ArrowLeft } from "../_libs/lucide-react.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/EmailCodeAccess-COHwXLLW.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function accessMessage(failure, step) {
	const { code, status, name } = failure;
	if (name === "AuthRetryableFetchError" || status === 0) return "Нет связи. Проверьте интернет и попробуйте ещё раз.";
	if (status === 429 || code === "over_email_send_rate_limit" || code === "over_request_rate_limit") return "Слишком много попыток. Подождите минуту и попробуйте снова.";
	if (code === "email_address_invalid" || code === "validation_failed") return "Проверьте адрес почты — в нём, похоже, опечатка.";
	if (code === "signup_disabled" || code === "otp_disabled") return "Регистрация сейчас закрыта.";
	if (step === "code") return "Код не подошёл или уже устарел. Проверьте цифры или запросите новый.";
	if (step === "password") {
		if (code === "email_not_confirmed") return "Почта ещё не подтверждена. Войдите по коду из письма.";
		return "Почта или пароль не подошли.";
	}
	return "Не удалось отправить письмо. Попробуйте ещё раз.";
}
/** Digits only, as typed or pasted from the letter («123 456», «123-456»). */
function codeDigits(value) {
	return value.replace(/\D/g, "").slice(0, 8);
}
function failureOf(error) {
	if (typeof error !== "object" || error === null) return {};
	const value = error;
	return {
		...typeof value.code === "string" ? { code: value.code } : {},
		...typeof value.status === "number" ? { status: value.status } : {},
		...typeof value.name === "string" ? { name: value.name } : {}
	};
}
/** Sign-in and registration share one path: the address, then the code from the letter. */
function EmailCodeAccess({ intent }) {
	const { user } = useAccount();
	const navigate = useNavigate();
	const reduced = useReducedMotion();
	const [step, setStep] = (0, import_react.useState)("email");
	const [email, setEmail] = (0, import_react.useState)("");
	const [code, setCode] = (0, import_react.useState)("");
	const [busy, setBusy] = (0, import_react.useState)(false);
	const [error, setError] = (0, import_react.useState)("");
	const [wait, setWait] = (0, import_react.useState)(0);
	const [resent, setResent] = (0, import_react.useState)(false);
	const codeField = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		if (user) navigate({
			to: "/dashboard",
			replace: true
		});
	}, [user, navigate]);
	(0, import_react.useEffect)(() => {
		if (wait <= 0) return;
		const timer = window.setTimeout(() => setWait((value) => value - 1), 1e3);
		return () => window.clearTimeout(timer);
	}, [wait]);
	(0, import_react.useEffect)(() => {
		if (step === "code") codeField.current?.focus();
	}, [step]);
	async function sendCode() {
		await sendAccessCode(email.trim());
		setWait(60);
	}
	async function run(action, failedStep) {
		setBusy(true);
		setError("");
		setResent(false);
		try {
			await action();
		} catch (failed) {
			setError(accessMessage(failureOf(failed), failedStep));
		} finally {
			setBusy(false);
		}
	}
	function submitEmail(event) {
		event.preventDefault();
		run(async () => {
			await sendCode();
			setCode("");
			setStep("code");
		}, "send");
	}
	function submitCode(event) {
		event.preventDefault();
		run(async () => {
			await confirmAccess(email.trim(), code);
			await navigate({
				to: "/dashboard",
				replace: true
			});
		}, "code");
	}
	function resend() {
		run(async () => {
			await sendCode();
			setResent(true);
		}, "send");
	}
	function show(next) {
		setError("");
		setResent(false);
		setStep(next);
	}
	const title = step === "code" ? "Проверьте почту" : intent === "signup" ? "Создать аккаунт" : "С возвращением";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
		className: "auth-screen",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "auth-inner",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("header", {
					className: "auth-header",
					children: step === "email" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
						to: "/",
						className: "parent-header-button",
						"aria-label": "Назад",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { size: 20 })
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "parent-header-button",
						"aria-label": "Назад",
						onClick: () => show("email"),
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { size: 20 })
					})
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "sr-only",
					children: "Морфей"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AnimatePresence, {
					mode: "wait",
					initial: false,
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(motion.div, {
						className: "auth-content",
						initial: {
							opacity: 0,
							y: reduced ? 0 : 12
						},
						animate: {
							opacity: 1,
							y: 0
						},
						exit: {
							opacity: 0,
							y: reduced ? 0 : -8
						},
						transition: { duration: reduced ? 0 : .28 },
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "journal-section-title",
								children: title
							}),
							step === "code" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "journal-section-note",
								children: [
									"Письмо отправлено на ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "auth-address",
										children: email.trim()
									}),
									". Введите код из него."
								]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "journal-section-note",
								children: intent === "signup" ? "Укажите почту — пришлём код. Пароль придумывать не нужно." : "Укажите почту аккаунта — пришлём код для входа."
							}),
							step === "email" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
								onSubmit: submitEmail,
								className: "auth-form",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Input, {
									type: "email",
									inputMode: "email",
									placeholder: "Электронная почта",
									"aria-label": "Электронная почта",
									autoComplete: "email",
									autoCapitalize: "none",
									required: true,
									value: email,
									onChange: (event) => setEmail(event.target.value)
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									disabled: busy,
									className: "auth-submit",
									type: "submit",
									children: busy ? "Отправляем…" : "Получить код"
								})]
							}),
							step === "code" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
								onSubmit: submitCode,
								className: "auth-form",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Input, {
									ref: codeField,
									className: "auth-code",
									type: "text",
									inputMode: "numeric",
									pattern: "[0-9]*",
									placeholder: "Код из письма",
									"aria-label": "Код из письма",
									autoComplete: "one-time-code",
									maxLength: 12,
									required: true,
									value: code,
									onChange: (event) => setCode(codeDigits(event.target.value))
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									disabled: busy || code.length < 6,
									className: "auth-submit",
									type: "submit",
									children: busy ? "Проверяем…" : "Продолжить"
								})]
							}),
							error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								role: "alert",
								className: "form-error",
								children: error
							}),
							resent && !error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								role: "status",
								className: "auth-status",
								children: "Отправили письмо ещё раз."
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "auth-links",
								children: [step === "code" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										disabled: busy || wait > 0,
										onClick: resend,
										children: wait > 0 ? `Отправить ещё раз через ${wait} с` : "Отправить письмо ещё раз"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										disabled: busy,
										onClick: () => show("email"),
										children: "Изменить почту"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "auth-hint",
										children: "Письма нет? Загляните в «Спам»."
									})
								] }), step === "email" && (intent === "signup" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
									to: "/auth",
									children: "Уже есть аккаунт? Войти"
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
									to: "/signup",
									children: "Создать аккаунт"
								}))]
							})
						]
					}, step)
				})
			]
		})
	});
}
//#endregion
export { EmailCodeAccess as t };
