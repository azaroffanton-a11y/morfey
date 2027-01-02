//#region ../persist/node_modules/@lovable.dev/webhooks-js/dist/index.js
var DEFAULT_SIGNATURE_HEADER = "x-lovable-signature";
var DEFAULT_TIMESTAMP_HEADER = "x-lovable-timestamp";
var DEFAULT_TOLERANCE_MS = 3e5;
var DEFAULT_MAX_BODY_BYTES = 1 << 20;
var WebhookError = class extends Error {
	constructor(code, message) {
		super(message);
		this.code = code;
	}
};
async function computeSignature(signedPayload, secret) {
	const encoder = new TextEncoder();
	const key = await crypto.subtle.importKey("raw", encoder.encode(secret), {
		name: "HMAC",
		hash: "SHA-256"
	}, false, ["sign"]);
	const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(signedPayload));
	return "sha256=" + Array.from(new Uint8Array(signature)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function constantTimeEqual(a, b) {
	if (a.length !== b.length) return false;
	let result = 0;
	for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return result === 0;
}
async function verifyWebhookSignature({ signedPayload, signature, secret, secrets }) {
	if (!signature) return false;
	const candidates = [secret, ...secrets ?? []].filter((value) => Boolean(value));
	if (candidates.length === 0) throw new WebhookError("missing_secret", "Missing webhook secret");
	for (const candidate of candidates) if (constantTimeEqual(signature, await computeSignature(signedPayload, candidate))) return true;
	return false;
}
function parseTimestamp(timestamp) {
	const numeric = Number(timestamp);
	if (Number.isFinite(numeric)) {
		if (Math.abs(numeric) < 0xe8d4a51000) return numeric * 1e3;
		return numeric;
	}
	const parsed = Date.parse(timestamp);
	if (!Number.isNaN(parsed)) return parsed;
	throw new WebhookError("invalid_timestamp", "Invalid webhook timestamp");
}
async function verifyWebhookRequest({ req, secret, secrets, signatureHeader = DEFAULT_SIGNATURE_HEADER, timestampHeader = DEFAULT_TIMESTAMP_HEADER, toleranceMs = DEFAULT_TOLERANCE_MS, maxBodyBytes = DEFAULT_MAX_BODY_BYTES, parser }) {
	const signature = req.headers.get(signatureHeader);
	const timestamp = req.headers.get(timestampHeader);
	if (!timestamp) throw new WebhookError("missing_timestamp", "Missing webhook timestamp");
	const timestampMs = parseTimestamp(timestamp);
	if (Math.abs(Date.now() - timestampMs) > toleranceMs) throw new WebhookError("stale_timestamp", "Webhook timestamp outside tolerance window");
	const body = await req.text();
	if (new TextEncoder().encode(body).length > maxBodyBytes) throw new WebhookError("body_too_large", "Webhook body exceeds size limit");
	if (!await verifyWebhookSignature({
		signedPayload: `${timestamp}.${body}`,
		signature,
		secret,
		secrets
	})) throw new WebhookError("invalid_signature", "Invalid webhook signature");
	const parseBody = parser ?? ((raw) => JSON.parse(raw));
	let payload;
	try {
		payload = parseBody(body);
	} catch {
		if (parser) throw new WebhookError("invalid_payload", "Failed to parse webhook payload");
		throw new WebhookError("invalid_json", "Invalid JSON in request body");
	}
	return {
		body,
		payload,
		timestamp
	};
}
//#endregion
//#region ../persist/node_modules/@lovable.dev/email-js/dist/index.js
var SDK_VERSION = "0.17.0";
var SDK_HEADER = "X-Lovable-SDK";
var SDK_HEADER_VALUE = `email-js/${SDK_VERSION}`;
function resolveApiBaseUrl(apiBaseUrl) {
	return (apiBaseUrl ?? "https://api.lovable.dev").replace(/\/$/, "");
}
var EmailAPIError = class extends Error {
	constructor(status, message, retryAfterSeconds, code = null) {
		super(message);
		this.name = "EmailAPIError";
		this.status = status;
		this.retryAfterSeconds = retryAfterSeconds;
		this.code = code;
	}
	get retryable() {
		return this.status === 429 || this.status >= 500 && this.status < 600;
	}
};
function parseRetryAfter(header) {
	if (!header) return null;
	const parsed = Number(header);
	if (!Number.isNaN(parsed)) return parsed;
	const date = new Date(header);
	if (!Number.isNaN(date.getTime())) return Math.max(0, Math.ceil((date.getTime() - Date.now()) / 1e3));
	return null;
}
function buildAuthHeaderValue(apiKey) {
	return `Bearer ${apiKey}`;
}
function parseErrorCode(body) {
	try {
		const parsed = JSON.parse(body);
		if (parsed && typeof parsed === "object" && "type" in parsed && typeof parsed.type === "string") return parsed.type;
	} catch {
		return null;
	}
	return null;
}
async function throwIfNotOk(response) {
	if (response.ok) return;
	const errorText = await response.text();
	const safeErrorText = errorText.length > 500 ? `${errorText.slice(0, 500)}...` : errorText;
	const retryAfterSeconds = parseRetryAfter(response.headers.get("Retry-After"));
	const code = parseErrorCode(errorText);
	if (response.status === 429) console.error("[email-js] rate limited:", {
		status: response.status,
		code,
		retryAfterSeconds
	});
	throw new EmailAPIError(response.status, `Email API error: ${response.status} ${safeErrorText}`, retryAfterSeconds, code);
}
var MAX_ATTACHMENTS_BYTES = 15e6;
var REFUSED_ENDINGS = new Set("ade adp apk appx appxbundle bat cab chm cmd com cpl diagcab diagcfg diagpkg dll dmg ex ex_ exe hta htm html img ins iso isp jar jnlp js jse lib lnk mde mht mhtml mjs msc msi msix msixbundle msp mst nsh pif ps1 scr sct shb shtml svg svgz sys url vb vbe vbs vhd vxd wsc wsf wsh xht xhtml xll".split(" "));
var MAX_FILENAME_BYTES = 255;
var PATH_OR_CONTROL = /[/\\\u0000-\u001F\u007F-\u009F]/;
function checkAttachments(attachments) {
	if (attachments == null) return [];
	if (!Array.isArray(attachments)) throw invalidAttachments("attachments must be a list of files");
	if (attachments.length > 10) throw invalidAttachments(`an email takes at most 10 attachments`);
	const files = attachments.map((attachment, index) => {
		const refuse = (reason) => invalidAttachments(`attachments[${index}] ${reason}`);
		if (typeof attachment !== "object" || attachment === null) throw refuse("must be a file with a filename and content");
		const refusal = filenameRefusal(attachment.filename);
		if (refusal) throw refuse(refusal);
		if (attachment.content_type != null && typeof attachment.content_type !== "string") throw refuse("has a content_type that is not a string");
		const body = contentBytes(attachment.content);
		if (!body) throw refuse("needs content as a Uint8Array, an ArrayBuffer or a Blob; decode a base64 string to bytes first");
		const size = body instanceof Blob ? body.size : body.byteLength;
		if (size === 0) throw refuse("has no content");
		const file = {
			filename: attachment.filename,
			body,
			size
		};
		const contentType = attachment.content_type || (body instanceof Blob ? body.type : "");
		if (contentType) file.content_type = contentType;
		return file;
	});
	if (files.reduce((total, file) => total + file.size, 0) > 15e6) throw invalidAttachments(`the attachments of an email hold at most ${MAX_ATTACHMENTS_BYTES} bytes together`);
	return files;
}
function filenameRefusal(name) {
	if (typeof name !== "string" || new TextEncoder().encode(name).byteLength > MAX_FILENAME_BYTES || PATH_OR_CONTROL.test(name) || name.replace(/[. ]+$/, "") === "") return `needs a filename that is one plain file name of 1 to ${MAX_FILENAME_BYTES} bytes, with no path`;
	const ending = refusedEnding(name) ?? refusedEnding(name.split(":", 1)[0]);
	return ending && `names a file of the type .${ending}: Lovable sends no file that runs or opens as a page`;
}
function refusedEnding(name) {
	const trimmed = name.replace(/[. ]+$/, "");
	const dot = trimmed.lastIndexOf(".");
	const ending = trimmed.slice(dot + 1).replace(/\u0130/g, "i").toLowerCase();
	return dot >= 0 && REFUSED_ENDINGS.has(ending) ? ending : void 0;
}
function contentBytes(content) {
	if (ArrayBuffer.isView(content)) return new Uint8Array(content.buffer, content.byteOffset, content.byteLength);
	if (content instanceof ArrayBuffer) return new Uint8Array(content);
	return content instanceof Blob ? content : void 0;
}
function invalidAttachments(reason) {
	return new EmailAPIError(400, `Invalid email attachments: ${reason}`, null, "invalid_attachments");
}
var DEFAULT_SEND_PATH = "/v1/messaging/email/send";
var PREPARE_UPLOADS_PATH = "/v1/messaging/email/prepare-uploads";
var HEADER_EXACT = /^[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?$/;
var ASCII_BLANK = /^[\t\n\v\f\r ]*$/;
var SEND_REQUEST_LIMIT_BYTES = 1 << 20;
var SEND_TIME_SHAPE = /^\d{4}-\d{2}-\d{2}T\d{1,2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
var SEND_AT_LOOKALIKES = [
	"sendAt",
	"scheduledAt",
	"scheduled_at"
];
var DEFAULT_UPLOAD_BUDGET = {
	prepareTimeoutMs: 1e4,
	putTimeoutMs: 1e4
};
var FILE_PUT_BYTES_PER_MS = 1024;
var UNQUOTED_NAME_SAFE = /^[A-Za-z0-9 !#$%&'*+\-/^_`{|}~]*$/;
var ADDRESS_SHAPE = /^[^\s@<>"(),;:\\[\].]+(\.[^\s@<>"(),;:\\[\].]+)*@[^\s@<>"(),;:\\[\].]+(\.[^\s@<>"(),;:\\[\].]+)*$/;
var CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
/**
* Builds an RFC 5322 From header from parts, quoting and escaping the display
* name so punctuation like ":" cannot yield an unparseable header. Strings pass through.
*/
function formatEmailFrom(from) {
	if (typeof from !== "object" || from === null) return from;
	const name = (from.name ?? "").trim();
	const address = (from.address ?? "").trim();
	if (CONTROL_CHARS.test(name + address)) throw new Error("from name and address must not contain control characters");
	if (!ADDRESS_SHAPE.test(address)) throw new Error(`Invalid from address: "${address}"`);
	if (new TextEncoder().encode(name).length > 200) throw new Error("from name must be at most 200 bytes");
	if (!name) return address;
	if (UNQUOTED_NAME_SAFE.test(name)) return `${name} <${address}>`;
	return `"${name.replace(/[\\"]/g, "\\$&")}" <${address}>`;
}
async function sendLovableEmail(payload, options) {
	return sendLovableEmailWithUploadBudget(payload, options, DEFAULT_UPLOAD_BUDGET);
}
async function sendLovableEmailWithUploadBudget(payload, options, budget) {
	const apiKey = options.apiKey;
	if (!apiKey) throw new Error("Missing Lovable API key");
	const authHeader = options.authHeader ?? "Authorization";
	const url = options.sendUrl || `${resolveApiBaseUrl(options.apiBaseUrl)}${DEFAULT_SEND_PATH}`;
	const idempotencyKey = options.idempotencyKey ?? payload.idempotency_key ?? payload.run_id;
	const apiHeaders = {
		[authHeader]: buildAuthHeaderValue(apiKey),
		"Content-Type": "application/json",
		[SDK_HEADER]: SDK_HEADER_VALUE
	};
	const headers = idempotencyKey ? {
		...apiHeaders,
		"Idempotency-Key": idempotencyKey
	} : apiHeaders;
	const { attachments, ...email } = payload;
	const sendAt = checkedSendAt(payload);
	const files = checkAttachments(attachments);
	const request = {
		...email,
		from: formatEmailFrom(payload.from)
	};
	if (sendAt !== void 0) request.send_at = sendAt;
	if (files.length > 0) request.attachments = files.map(() => ({}));
	const upload = refusedForShape(request) ? void 0 : await uploadEmail(options, {
		...apiHeaders,
		...sendIdentityHeaders(payload)
	}, request, files, budget);
	if (upload && "send" in upload) return upload.send;
	Object.assign(request, upload);
	const response = await fetch(url, {
		method: "POST",
		headers,
		body: JSON.stringify(request)
	});
	await throwIfNotOk(response);
	return await response.json();
}
function checkedSendAt(payload) {
	const sendAt = payload.send_at;
	if (sendAt === void 0) {
		const fields = payload;
		const lookalike = SEND_AT_LOOKALIKES.find((name) => notYetDue(fields[name]));
		if (lookalike) throw invalidSendAt(`"${lookalike}" is not a field of a send, so Lovable would send the email now and not at that time. Set send_at to send at a later time, or remove ${lookalike}.`);
		return;
	}
	if (typeof sendAt === "string" && SEND_TIME_SHAPE.test(sendAt)) return sendAt;
	throw invalidSendAt("send_at must be an RFC 3339 string with Z or an offset, such as \"2026-12-11T09:00:00Z\" (toISOString() of a Date gives one). Leave it out to send now.");
}
function notYetDue(value) {
	let time;
	if (value instanceof Date) time = value.getTime();
	else if (typeof value === "number" || typeof value === "string" && /^\s*\d+\s*$/.test(value)) {
		const count = Number(value);
		time = count < 1e11 ? count * 1e3 : count;
	} else if (typeof value === "string" && value.trim() !== "") time = Date.parse(value.trim());
	else return false;
	return !(time <= Date.now());
}
function invalidSendAt(reason) {
	return new EmailAPIError(400, `Invalid send time: ${reason}`, null, "invalid_request");
}
function bodyPayloadDocument(request, attachments) {
	const document = {
		v: 1,
		from: request.from,
		to: request.to,
		subject: request.subject,
		html: request.html,
		text: request.text
	};
	if (request.cc?.length) document.cc = request.cc;
	if (request.bcc?.length) document.bcc = request.bcc;
	if (request.reply_to) document.reply_to = request.reply_to;
	if (request.label) document.label = request.label;
	if (request.test_mode) document.test_mode = true;
	if (request.message_id) document.message_id = request.message_id;
	if (request.essential) document.essential = true;
	if (attachments.length > 0) document.attachments = attachments;
	return document;
}
function sendIdentityHeaders(payload) {
	if (payload.cc?.length || payload.bcc?.length || !headerExact(payload.to)) return {};
	const recipient = { "X-Lovable-Recipient": payload.to };
	if (typeof payload.run_id === "string" && payload.run_id.trim()) return headerExact(payload.run_id) ? {
		...recipient,
		"X-Lovable-Run-Id": payload.run_id
	} : {};
	return headerExact(payload.idempotency_key) ? {
		...recipient,
		"Idempotency-Key": payload.idempotency_key
	} : {};
}
function headerExact(value) {
	return typeof value === "string" && HEADER_EXACT.test(value);
}
function refusedForShape(request) {
	return [
		request.to,
		request.from,
		request.subject,
		request.html,
		request.text
	].some(missing) || missing(request.run_id) && missing(request.idempotency_key) || new TextEncoder().encode(JSON.stringify(request)).byteLength > SEND_REQUEST_LIMIT_BYTES;
}
function missing(value) {
	return value == null || Array.isArray(value) || typeof value === "string" && ASCII_BLANK.test(value);
}
async function uploadEmail(options, apiHeaders, request, files, budget) {
	const prepareUrl = prepareUploadsUrl(options);
	const slots = { files: [{ type: "body" }, ...files.map((file) => ({
		type: "attachment",
		size_bytes: file.size
	}))] };
	let prepareResponse;
	try {
		prepareResponse = await tryTwice(() => fetch(prepareUrl, {
			method: "POST",
			headers: apiHeaders,
			body: JSON.stringify(slots),
			signal: AbortSignal.timeout(budget.prepareTimeoutMs)
		}));
	} catch (error) {
		return uploadSkipped(`prepare ${errorClass(error)}`, files, request);
	}
	if (prepareResponse.status === 204) {
		if (files.length > 0) throw attachmentsUnavailable();
		if (request.essential) throw essentialUnavailable();
		return;
	}
	if (prepareResponse.status >= 500) {
		discardBody(prepareResponse);
		return uploadSkipped(`prepare ${prepareResponse.status}`, files, request);
	}
	try {
		await throwIfNotOk(prepareResponse);
	} catch (error) {
		if (error instanceof EmailAPIError && error.code === null) return uploadSkipped(`prepare ${error.status}`, files, request);
		throw error;
	}
	const prepared = await prepareResponse.json().catch(() => void 0);
	if (prepared?.send?.success === true) return { send: prepared.send };
	const [body, ...fileSlots] = preparedFiles(prepared, 1 + files.length);
	if (!body) return uploadSkipped("prepare malformed", files, request);
	const attachments = files.map((file, index) => {
		const named = {
			payload_id: fileSlots[index].payload_id,
			filename: file.filename
		};
		return file.content_type ? {
			...named,
			content_type: file.content_type
		} : named;
	});
	const bytes = new TextEncoder().encode(JSON.stringify(bodyPayloadDocument(request, attachments)));
	if (bytes.byteLength > body.size_limit_bytes) throw uploadFailed("payload above limit", 413);
	await putUpload(body, bytes, "application/json", budget.putTimeoutMs);
	for (const [index, file] of files.entries()) {
		const timeoutMs = budget.putTimeoutMs + Math.ceil(file.size / FILE_PUT_BYTES_PER_MS);
		await putUpload(fileSlots[index], file.body, "application/octet-stream", timeoutMs);
	}
	const uploaded = { body_payload_id: body.payload_id };
	if (files.length > 0) uploaded.attachments = fileSlots.map((slot) => ({ payload_id: slot.payload_id }));
	return uploaded;
}
async function putUpload(slot, body, contentType, timeoutMs) {
	let response;
	try {
		response = await tryTwice(() => fetch(slot.upload_url, {
			method: "PUT",
			headers: {
				...slot.headers,
				"Content-Type": contentType
			},
			body,
			signal: AbortSignal.timeout(timeoutMs)
		}));
	} catch (error) {
		throw uploadFailed(`put ${errorClass(error)}`);
	}
	if (!response.ok) {
		discardBody(response);
		if (response.status !== 412) throw uploadFailed(`put ${response.status}`);
	}
}
function prepareUploadsUrl(options) {
	if (!options.sendUrl) return `${resolveApiBaseUrl(options.apiBaseUrl)}${PREPARE_UPLOADS_PATH}`;
	const sendUrl = new URL(options.sendUrl);
	return `${sendUrl.origin}${PREPARE_UPLOADS_PATH}${sendUrl.search}`;
}
async function tryTwice(send) {
	try {
		const response = await send();
		if (response.status < 500) return response;
		discardBody(response);
	} catch {}
	return send();
}
function uploadSkipped(reason, files, request) {
	if (files.length > 0 || request.essential) throw uploadFailed(reason);
	console.warn(`[email-js] upload skipped: ${reason}`);
}
function uploadFailed(reason, status = 503) {
	return new EmailAPIError(status, `Email upload failed: ${reason}`, null, "upload_failed");
}
function attachmentsUnavailable() {
	return new EmailAPIError(409, "Email attachments cannot be sent: Lovable takes this send inline, which carries no file. It does so for a send that names the dev environment, and in a workspace whose email does not go through its email queue.", null, "attachments_unavailable");
}
function essentialUnavailable() {
	return new EmailAPIError(403, "This email cannot be sent as essential: Lovable takes this send inline, which adds the unsubscribe link. It does so for a send that names the dev environment, and in a workspace whose email does not go through its email queue.", null, "essential_unavailable");
}
function preparedFiles(prepared, count) {
	const files = prepared?.files;
	return files?.length === count && files.every((file) => typeof file?.payload_id === "string" && typeof file.upload_url === "string" && typeof file.size_limit_bytes === "number" && typeof file.headers === "object" && file.headers !== null) ? files : [];
}
function discardBody(response) {
	response.body?.cancel().catch(() => void 0);
}
function errorClass(error) {
	return error instanceof Error ? error.name : typeof error;
}
var WEBHOOK_ERROR_STATUS = {
	missing_secret: 401,
	missing_timestamp: 401,
	invalid_timestamp: 401,
	stale_timestamp: 401,
	invalid_signature: 401,
	body_too_large: 400,
	invalid_json: 400,
	invalid_payload: 400
};
function parseAuthEmailWebhookPayload(body) {
	const parsed = JSON.parse(body);
	const payload = parsed;
	if (!parsed || typeof parsed !== "object" || typeof payload.version !== "string" || payload.type !== "auth" || !payload.data || typeof payload.data !== "object" || typeof payload.data.action_type !== "string" || typeof payload.data.email !== "string") throw new Error("Invalid auth email webhook payload");
	return payload;
}
function domainOfAddress(from) {
	return /@([^@\s<>]+)>?\s*$/.exec(from.trim())?.[1];
}
function isNonEmptyString(value) {
	return typeof value === "string" && value !== "";
}
function lovableAuthRejectReason(data) {
	switch (data.action_type) {
		case "email_changed_notice": return isNonEmptyString(data.new_email) ? void 0 : "Missing new_email";
		case "invite": return isNonEmptyString(data.url) ? void 0 : "Missing url";
		case "signup_confirmation":
		case "sign_in_otp":
		case "recovery_otp":
		case "email_change_otp": return isNonEmptyString(data.code) ? void 0 : "Missing code";
	}
}
function createAuthEmailHandler(options) {
	if (options.provider === "lovable_auth") return createHandler(options, options.emails, lovableAuthRejectReason, (data) => ({
		...data,
		locale: typeof data.locale === "string" && data.locale !== "" ? data.locale : "en"
	}));
	return createHandler(options, options.emails, () => void 0, (data) => data);
}
function createHandler(options, emails, rejectReason, normalize) {
	const { apiKey } = options;
	if (!apiKey) throw new Error("Missing Lovable API key");
	const from = formatEmailFrom(options.from);
	const replyTo = options.replyTo === void 0 ? void 0 : formatEmailFrom(options.replyTo);
	const senderDomain = options.senderDomain ?? domainOfAddress(from);
	if (!senderDomain) throw new Error(`Cannot derive a sender domain from "${from}"; pass senderDomain`);
	return async (req) => {
		if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, {
			status: 405,
			headers: { Allow: "POST" }
		});
		let event;
		try {
			({payload: event} = await verifyWebhookRequest({
				req,
				secret: apiKey,
				parser: parseAuthEmailWebhookPayload
			}));
		} catch (error) {
			if (error instanceof WebhookError) return Response.json({ error: error.message }, { status: WEBHOOK_ERROR_STATUS[error.code] });
			console.error("[email-js] auth webhook verification failed:", error);
			return Response.json({ error: "Webhook verification failed" }, { status: 500 });
		}
		if (!event.run_id) return Response.json({ error: "Missing run_id" }, { status: 400 });
		if (event.version !== "1") return Response.json({ error: `Unsupported payload version: ${event.version}` }, { status: 400 });
		const actionType = event.data.action_type;
		const definition = Object.prototype.hasOwnProperty.call(emails, actionType) ? emails[actionType] : void 0;
		if (!definition) return Response.json({
			error: "unsupported_action_type",
			action_type: actionType,
			supported_action_types: Object.keys(emails)
		}, { status: 400 });
		const data = normalize(event.data);
		const reason = rejectReason(data);
		if (reason) return Response.json({ error: reason }, { status: 400 });
		try {
			const { render } = await import("../@react-email/render+[...].mjs").then((n) => n.t);
			const { subject, element } = typeof definition === "function" ? await definition(data) : {
				subject: definition.subject,
				element: await definition.render(data)
			};
			const html = await render(element);
			const text = await render(element, { plainText: true });
			await sendLovableEmail({
				run_id: event.run_id,
				to: data.email,
				from,
				sender_domain: senderDomain,
				reply_to: replyTo,
				subject,
				html,
				text,
				purpose: "transactional",
				label: actionType
			}, {
				apiKey,
				sendUrl: options.sendUrl
			});
		} catch (error) {
			console.error("[email-js] auth email send failed:", error);
			if (error instanceof EmailAPIError && !error.retryable) return Response.json({ error: "Email send rejected" }, { status: 400 });
			return Response.json({ error: "Failed to send email" }, { status: 500 });
		}
		return Response.json({
			success: true,
			sent: true
		});
	};
}
//#endregion
export { createAuthEmailHandler as t };
