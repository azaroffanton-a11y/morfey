import "../_runtime.mjs";
import { a as require_react } from "../_libs/@ai-sdk/react+[...].mjs";
import { accessRoutine } from "./db.server.mjs";
import { createHash } from "node:crypto";
require_react();
var hash = (value) => createHash("sha256").update(value, "utf8").digest("hex");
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
//#endregion
export { sessionAccount };
