import { o as __toESM } from "../_runtime.mjs";
import { a as require_react } from "../_libs/@ai-sdk/react+[...].mjs";
import { accessRoutine } from "./db.server-YHtUBO2z.mjs";
import { createHash, randomBytes, randomInt } from "node:crypto";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/access.server-DErnG25N.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var hash = (value) => createHash("sha256").update(value, "utf8").digest("hex");
var cleaned = (email) => email.trim().toLowerCase();
var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
async function letter(code) {
	const [{ render }, { MagicLinkEmail }] = await Promise.all([import("../_libs/@react-email/render+[...].mjs").then((n) => n.t), import("./magic-link-DrPWKr3J.mjs").then((n) => n.n)]);
	const element = (0, import_react.createElement)(MagicLinkEmail, { token: code });
	const [html, text] = await Promise.all([render(element), render(element, { plainText: true })]);
	return {
		subject: "Код для входа в Морфея",
		html,
		text
	};
}
async function requestCode(email, address) {
	const to = cleaned(email);
	if (to.length > 320 || !EMAIL.test(to)) return "invalid";
	const code = String(randomInt(0, 1e6)).padStart(6, "0");
	const codeHash = hash(`${to}:${code}`);
	const issued = await accessRoutine("issue_code", {
		p_email: to,
		p_code_hash: codeHash,
		p_address: address
	});
	if (issued.error) return "failed";
	if (issued.data !== "sent") return issued.data === "wait" || issued.data === "limit" || issued.data === "invalid" ? issued.data : "failed";
	try {
		const { sendMail } = await import("./mail.server-CaH-eWAC.mjs");
		await sendMail({
			to,
			...await letter(code)
		});
		return "sent";
	} catch {
		await accessRoutine("withdraw_code", {
			p_email: to,
			p_code_hash: codeHash
		});
		return "failed";
	}
}
async function confirmCode(email, code, address) {
	const to = cleaned(email);
	if (!/^\d{6}$/.test(code) || !EMAIL.test(to)) return null;
	const token = randomBytes(32).toString("base64url");
	const redeemed = await accessRoutine("redeem_code", {
		p_email: to,
		p_code_hash: hash(`${to}:${code}`),
		p_token_hash: hash(token),
		p_address: address
	});
	if (redeemed.error) throw new Error("Sign-in is unavailable", { cause: redeemed.error });
	return typeof redeemed.data === "string" ? {
		id: redeemed.data,
		email: to,
		token
	} : null;
}
async function sessionAccount(token) {
	if (token.length < 32 || token.length > 128) return null;
	const found = await accessRoutine("session_account", { p_token_hash: hash(token) });
	if (found.error) throw new Error("Sign-in is unavailable", { cause: found.error });
	const value = found.data;
	return value && typeof value.id === "string" && typeof value.email === "string" ? {
		id: value.id,
		email: value.email
	} : null;
}
async function endSession(token) {
	const ended = await accessRoutine("end_session", { p_token_hash: hash(token) });
	if (ended.error) throw new Error("Sign-out is unavailable", { cause: ended.error });
}
//#endregion
export { confirmCode, endSession, requestCode, sessionAccount };
