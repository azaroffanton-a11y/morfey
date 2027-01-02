import { r as __exportAll } from "../_runtime.mjs";
import { c as objectType, f as unknownType, i as discriminatedUnionType, l as recordType, o as literalType, t as arrayType, u as stringType } from "../_libs/zod.mjs";
import { a as streamResponse$1, i as streamMessage$1, n as generateChatCompletion$1, r as streamChatCompletion$1 } from "../_libs/lovable.dev__ai-gateway.mjs";
import { t as __exportAll$1 } from "./rolldown-runtime-D7D4PA-g.mjs";
import { t as PRODUCTION_MODELS } from "./production-models-Bl3n1rfv.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/model-provider.server-B1g6heji.js
var model_provider_server_B1g6heji_exports = /* @__PURE__ */ __exportAll({
	n: () => model_provider_server_exports,
	r: () => streamResponse,
	t: () => generateChatCompletion
});
var model_provider_server_exports = /* @__PURE__ */ __exportAll$1({
	ProxyAPIError: () => ProxyAPIError,
	generateChatCompletion: () => generateChatCompletion,
	streamChatCompletion: () => streamChatCompletion,
	streamMessage: () => streamMessage,
	streamResponse: () => streamResponse
});
[...new Set(Object.values(PRODUCTION_MODELS))];
var ProxyAPIError = class extends Error {
	outcome;
	httpStatus;
	name = "ProxyAPIError";
	code = "model_provider_error";
	ids = {};
	recovery = "manual";
	constructor(message, outcome = "unknown", httpStatus) {
		super(message);
		this.outcome = outcome;
		this.httpStatus = httpStatus;
	}
};
function usesProxyAPI() {
	const provider = process.env["AI_PROVIDER"]?.trim() || "lovable";
	if (provider !== "lovable" && provider !== "proxyapi") throw new ProxyAPIError("Неизвестная настройка сервиса моделей.", "not_started");
	return provider === "proxyapi";
}
async function proxyRequest(path, payload, signal) {
	const key = process.env["PROXYAPI_KEY"]?.trim();
	if (!key) throw new ProxyAPIError("Ключ сервиса моделей не настроен.", "not_started");
	let response;
	try {
		response = await fetch(`https://api.proxyapi.ru/v1/${path}`, {
			method: payload ? "POST" : "GET",
			headers: {
				Authorization: `Bearer ${key}`,
				"Content-Type": "application/json"
			},
			...payload ? { body: JSON.stringify(payload) } : {},
			...signal ? { signal } : {},
			redirect: "error"
		});
	} catch {
		throw new ProxyAPIError("Связь с сервисом моделей прервалась. Запрос не повторён.");
	}
	if (!response.ok) {
		await response.body?.cancel().catch(() => {});
		throw new ProxyAPIError("Сервис моделей не выполнил запрос. Проверьте доступ, баланс и настройки ключа.", [
			400,
			401,
			402,
			403,
			404,
			422,
			429
		].includes(response.status) ? "not_started" : "unknown", response.status);
	}
	return response;
}
async function* proxyEvents(response) {
	if (!response.body) throw new ProxyAPIError("Сервис моделей не вернул поток.");
	const reader = response.body.getReader();
	const decoder = new TextDecoder();
	let buffer = "";
	let data = [];
	const decode = (value) => {
		try {
			return JSON.parse(value);
		} catch {
			throw new ProxyAPIError("Сервис моделей вернул некорректный поток.");
		}
	};
	try {
		while (true) {
			const { value, done } = await reader.read();
			buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
			if (done && buffer && !buffer.endsWith("\n")) buffer += "\n";
			let boundary;
			while ((boundary = buffer.indexOf("\n")) >= 0) {
				const line = buffer.slice(0, boundary).replace(/\r$/, "");
				buffer = buffer.slice(boundary + 1);
				if (!line) {
					if (data.length) {
						const text = data.join("\n");
						data = [];
						if (text === "[DONE]") return;
						yield decode(text);
					}
				} else if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
			}
			if (buffer.length + data.reduce((n, line) => n + line.length, 0) > 2e6) throw new ProxyAPIError("Сервис моделей вернул слишком большой фрагмент.");
			if (done) {
				if (data.length && data.join("\n") !== "[DONE]") yield decode(data.join("\n"));
				return;
			}
		}
	} catch (error) {
		if (error instanceof ProxyAPIError) throw error;
		throw new ProxyAPIError("Поток модели прервался. Запрос не повторён.");
	} finally {
		await reader.cancel().catch(() => {});
		reader.releaseLock();
	}
}
var outputMessage = objectType({
	type: literalType("message"),
	content: arrayType(unknownType()).transform((parts) => parts.flatMap((part) => {
		const parsed = objectType({
			type: literalType("output_text"),
			text: stringType()
		}).safeParse(part);
		return parsed.success ? [parsed.data] : [];
	}))
});
var responseEvent = discriminatedUnionType("type", [
	objectType({
		type: literalType("response.output_text.delta"),
		delta: stringType()
	}),
	objectType({
		type: literalType("response.refusal.delta"),
		delta: stringType()
	}),
	objectType({
		type: literalType("response.completed"),
		response: objectType({
			status: stringType(),
			output: arrayType(unknownType()).transform((items) => items.flatMap((item) => {
				const parsed = outputMessage.safeParse(item);
				return parsed.success ? [parsed.data] : [];
			}))
		})
	}),
	objectType({ type: literalType("response.incomplete") })
]);
var eventKind = objectType({ type: stringType() });
function checkError(event) {
	const parsed = eventKind.safeParse(event);
	if (parsed.success && ["error", "response.failed"].includes(parsed.data.type)) throw new ProxyAPIError("Модель не завершила ответ. Запрос не повторён.");
	return parsed.success ? parsed.data.type : null;
}
var usageFields = recordType(stringType(), unknownType());
var usageHolder = objectType({
	usage: unknownType().optional(),
	response: objectType({ usage: unknownType().optional() }).optional(),
	message: objectType({ usage: unknownType().optional() }).optional()
});
function usageMeter(purpose, model) {
	const started = Date.now();
	const tokens = {};
	const add = (usage, prefix = "") => {
		const fields = usageFields.safeParse(usage);
		if (!fields.success) return;
		for (const [key, value] of Object.entries(fields.data)) if (typeof value === "number") tokens[prefix + key] = value;
		else if (!prefix) add(value, `${key}.`);
	};
	return {
		read(event) {
			const holder = usageHolder.safeParse(event);
			if (!holder.success) return;
			add(holder.data.message?.usage);
			add(holder.data.response?.usage);
			add(holder.data.usage);
		},
		report(outcome) {
			console.info("Model usage", JSON.stringify({
				purpose,
				model,
				outcome,
				ms: Date.now() - started,
				...tokens
			}));
		}
	};
}
async function* metered(source, meter) {
	let outcome = "interrupted";
	try {
		for await (const event of source) {
			meter.read(event);
			yield event;
		}
		outcome = "complete";
	} finally {
		meter.report(outcome);
	}
}
function metering(payload, options) {
	const { purpose = "unnamed", ...call } = options;
	return {
		call,
		meter: usageMeter(purpose, payload.model)
	};
}
async function streamResponse(payload, options = {}) {
	const { call, meter } = metering(payload, options);
	if (!usesProxyAPI()) return metered(await streamResponse$1(payload, call), meter);
	const response = await proxyRequest("responses", {
		...payload,
		stream: true
	}, call.signal);
	return metered((async function* () {
		for await (const raw of proxyEvents(response)) {
			const kind = checkError(raw);
			meter.read(raw);
			if (!kind || ![
				"response.output_text.delta",
				"response.refusal.delta",
				"response.completed",
				"response.incomplete"
			].includes(kind)) continue;
			const parsed = responseEvent.safeParse(raw);
			if (!parsed.success) throw new ProxyAPIError("Некорректный ответ сервиса моделей.");
			yield parsed.data;
		}
	})(), meter);
}
async function streamMessage(payload, options = {}) {
	const { call, meter } = metering(payload, options);
	if (!usesProxyAPI()) return metered(await streamMessage$1(payload, call), meter);
	const response = await proxyRequest("messages", {
		...payload,
		stream: true
	}, call.signal);
	return metered((async function* () {
		for await (const event of proxyEvents(response)) {
			checkError(event);
			yield event;
		}
	})(), meter);
}
var chatResponse = objectType({ choices: arrayType(objectType({
	finish_reason: stringType().nullable(),
	message: objectType({ content: stringType().nullable() })
})) });
async function generateChatCompletion(payload, options = {}) {
	const { call, meter } = metering(payload, options);
	let outcome = "interrupted";
	try {
		if (!usesProxyAPI()) {
			const result = await generateChatCompletion$1(payload, call);
			meter.read(result);
			outcome = "complete";
			return result;
		}
		const response = await proxyRequest("chat/completions", {
			...payload,
			stream: false
		}, call.signal);
		let body;
		try {
			body = await response.json();
		} catch {
			throw new ProxyAPIError("Сервис моделей вернул некорректный ответ.");
		}
		meter.read(body);
		const parsed = chatResponse.safeParse(body);
		if (!parsed.success) throw new ProxyAPIError("Сервис моделей вернул некорректный ответ.");
		outcome = "complete";
		return parsed.data;
	} finally {
		meter.report(outcome);
	}
}
var chatChunk = objectType({ choices: arrayType(objectType({
	delta: objectType({ content: stringType().nullish() }),
	finish_reason: stringType().nullish()
})) });
var chatFailure = objectType({ error: recordType(stringType(), unknownType()) });
async function streamChatCompletion(payload, options = {}) {
	const { call, meter } = metering(payload, options);
	if (!usesProxyAPI()) return metered(await streamChatCompletion$1(payload, call), meter);
	const response = await proxyRequest("chat/completions", {
		...payload,
		stream: true
	}, call.signal);
	return metered((async function* () {
		for await (const raw of proxyEvents(response)) {
			if (chatFailure.safeParse(raw).success) throw new ProxyAPIError("Модель не завершила ответ. Запрос не повторён.");
			meter.read(raw);
			const parsed = chatChunk.safeParse(raw);
			if (!parsed.success) throw new ProxyAPIError("Некорректный ответ сервиса моделей.");
			yield parsed.data;
		}
	})(), meter);
}
//#endregion
export { model_provider_server_B1g6heji_exports as n, streamResponse as r, generateChatCompletion as t };
