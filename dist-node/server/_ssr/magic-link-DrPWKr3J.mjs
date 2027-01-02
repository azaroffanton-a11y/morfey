import { i as require_jsx_runtime } from "../_libs/@ai-sdk/react+[...].mjs";
import { t as Body } from "../_libs/react-email__body.mjs";
import { t as Button } from "../_libs/react-email__button.mjs";
import { t as Container } from "../_libs/react-email__container.mjs";
import { t as Head } from "../_libs/react-email__head.mjs";
import { t as Heading } from "../_libs/react-email__heading.mjs";
import { t as Html } from "../_libs/react-email__html.mjs";
import { t as Link } from "../_libs/react-email__link.mjs";
import { t as Preview } from "../_libs/react-email__preview.mjs";
import { t as Section } from "../_libs/react-email__section.mjs";
import { t as Text } from "../_libs/react-email__text.mjs";
import { t as __exportAll } from "./rolldown-runtime-D7D4PA-g.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/magic-link-DrPWKr3J.js
var import_jsx_runtime = require_jsx_runtime();
function AccessEmail({ title, preview, children, token, confirmationUrl, buttonLabel = "Продолжить", note = "Если вы не запрашивали это письмо, просто проигнорируйте его. Никому не сообщайте код." }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Html, {
		lang: "ru",
		dir: "ltr",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Head, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Preview, { children: preview }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Body, {
				style: {
					margin: "0",
					backgroundColor: "#080a12",
					fontFamily: "Arial, Helvetica, sans-serif",
					color: "#ececf2"
				},
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Container, {
					style: {
						maxWidth: "480px",
						padding: "48px 24px"
					},
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Text, {
							style: {
								margin: "0 0 40px",
								color: "#e4e1f2",
								fontFamily: "Georgia, serif",
								fontSize: "30px",
								letterSpacing: "1px"
							},
							children: "Морфей"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Heading, {
							style: {
								margin: "0 0 20px",
								fontSize: "26px",
								lineHeight: "1.3",
								fontWeight: "500"
							},
							children: title
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Section, {
							style: {
								color: "#b8b8c8",
								fontSize: "16px",
								lineHeight: "1.7"
							},
							children
						}),
						token && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Text, {
							style: {
								backgroundColor: "#151724",
								border: "1px solid #303247",
								borderRadius: "16px",
								padding: "24px 12px",
								margin: "28px 0",
								color: "#f4f2fc",
								fontSize: "32px",
								fontFamily: "Courier New, monospace",
								letterSpacing: "6px",
								textAlign: "center"
							},
							children: token
						}),
						confirmationUrl && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [token && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Text, {
							style: {
								color: "#9898ad",
								fontSize: "14px",
								lineHeight: "1.6"
							},
							children: "Или продолжите по ссылке на этом устройстве."
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							href: confirmationUrl,
							style: {
								backgroundColor: "#e4e1f2",
								color: "#171521",
								borderRadius: "12px",
								padding: "16px 24px",
								fontSize: "15px",
								textDecoration: "none"
							},
							children: buttonLabel
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Text, {
							style: {
								margin: "32px 0 0",
								color: "#9898ad",
								fontSize: "13px",
								lineHeight: "1.7"
							},
							children: note
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Text, {
							style: {
								margin: "36px 0 0",
								paddingTop: "24px",
								borderTop: "1px solid #252737",
								fontSize: "12px",
								color: "#9898ad"
							},
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
								href: "https://morfey.kids",
								style: {
									color: "#b8b8c8",
									textDecoration: "none"
								},
								children: "morfey.kids"
							}), " · Сказки, которые начинаются с разговора"]
						})
					]
				})
			})
		]
	});
}
var magic_link_exports = /* @__PURE__ */ __exportAll({
	MagicLinkEmail: () => MagicLinkEmail,
	default: () => MagicLinkEmail
});
function MagicLinkEmail(props) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AccessEmail, {
		...props,
		title: "Ваш код для входа",
		preview: "Код для входа в Морфея",
		buttonLabel: "Войти в Морфея",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Text, {
			style: {
				margin: "0",
				lineHeight: "1.7"
			},
			children: "Введите этот одноразовый код на экране входа в Морфея."
		})
	});
}
//#endregion
export { magic_link_exports as n, AccessEmail as r, MagicLinkEmail as t };
