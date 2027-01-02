import { t as AwsClient } from "../_libs/aws4fetch.mjs";
import { t as eveningLog } from "./evening-log.server-CPGLMv12.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/mail.server-CaH-eWAC.js
var ENDPOINT = "https://postbox.cloud.yandex.net/v2/email/outbound-emails";
var SENDER_NAME = "Морфей";
var SENDER_ADDRESS = "noreply@morfey.kids";
var MAIL_LIMIT_MS = 1e4;
var signer;
function configured() {
	if (!signer) {
		const read = (name) => {
			const value = process.env[name];
			if (!value) throw new Error(`${name} is not set`);
			return value;
		};
		signer = new AwsClient({
			accessKeyId: read("MEDIA_ACCESS_KEY_ID"),
			secretAccessKey: read("MEDIA_SECRET_ACCESS_KEY"),
			region: process.env["MEDIA_REGION"] ?? "ru-central1",
			service: "ses",
			retries: 0
		});
	}
	return signer;
}
var sender = () => `=?UTF-8?B?${Buffer.from(SENDER_NAME, "utf8").toString("base64")}?= <${SENDER_ADDRESS}>`;
async function sendMail(letter) {
	const started = Date.now();
	const report = (outcome, extra = {}) => eveningLog("mail", {
		outcome,
		ms: Date.now() - started,
		...extra
	});
	let response;
	try {
		response = await configured().fetch(process.env["MAIL_ENDPOINT"] ?? ENDPOINT, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			signal: AbortSignal.timeout(MAIL_LIMIT_MS),
			body: JSON.stringify({
				FromEmailAddress: sender(),
				Destination: { ToAddresses: [letter.to] },
				Content: { Simple: {
					Subject: {
						Data: letter.subject,
						Charset: "UTF-8"
					},
					Body: {
						Html: {
							Data: letter.html,
							Charset: "UTF-8"
						},
						Text: {
							Data: letter.text,
							Charset: "UTF-8"
						}
					}
				} }
			})
		});
	} catch (failure) {
		report("unreachable", { code: failure instanceof Error ? failure.name : void 0 });
		throw new Error("Mail was not sent", { cause: failure });
	}
	await response.body?.cancel();
	if (!response.ok) {
		report("refused", { status: response.status });
		throw new Error("Mail was not sent");
	}
	report("sent");
}
//#endregion
export { sendMail };
