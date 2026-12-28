import * as gateway from "@lovable.dev/ai-gateway";
import { z } from "zod";
import { PRODUCTION_MODELS } from "./production-models";

// Native surfaces are preserved: no prompt rewrites or model substitutions.
// Every model the service calls, each once: what the VM's key must be allowed to use.
export const PROXYAPI_MODELS = [...new Set(Object.values(PRODUCTION_MODELS))];

export class ProxyAPIError extends Error {
  override readonly name = "ProxyAPIError";
  readonly code = "model_provider_error";
  readonly ids = {};
  readonly recovery = "manual";
  constructor(
    message: string,
    readonly outcome: "unknown" | "not_started" = "unknown",
    readonly httpStatus?: number,
  ) { super(message); }
}

function usesProxyAPI() {
  const provider = process.env["AI_PROVIDER"]?.trim() || "lovable";
  if (provider !== "lovable" && provider !== "proxyapi")
    throw new ProxyAPIError("Неизвестная настройка сервиса моделей.", "not_started");
  return provider === "proxyapi";
}

// The longest measured story takes about a minute; nothing is replayed after the limit.
export const MODEL_LIMIT_MS = 180_000;

async function proxyRequest(path: string, payload?: object, signal?: AbortSignal) {
  const key = process.env["PROXYAPI_KEY"]?.trim();
  if (!key) throw new ProxyAPIError("Ключ сервиса моделей не настроен.", "not_started");
  // Covers the whole answer, streamed or not: a silent provider must not hold its caller.
  const limit = AbortSignal.timeout(MODEL_LIMIT_MS);
  let response: Response;
  try {
    response = await fetch(`https://api.proxyapi.ru/v1/${path}`, {
      method: payload ? "POST" : "GET",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
      signal: signal ? AbortSignal.any([signal, limit]) : limit,
      redirect: "error",
    });
  } catch {
    // A connection failure is not proof that a paid request never ran.
    throw new ProxyAPIError("Связь с сервисом моделей прервалась. Запрос не повторён.");
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    // Never expose provider bodies: they can echo credentials or private input.
    const rejected = [400, 401, 402, 403, 404, 422, 429].includes(response.status);
    throw new ProxyAPIError(
      "Сервис моделей не выполнил запрос. Проверьте доступ, баланс и настройки ключа.",
      rejected ? "not_started" : "unknown", response.status,
    );
  }
  return response;
}

async function* proxyEvents(response: Response): AsyncGenerator<unknown> {
  if (!response.body) throw new ProxyAPIError("Сервис моделей не вернул поток.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let data: string[] = [];
  const decode = (value: string): unknown => {
    try { return JSON.parse(value); }
    catch { throw new ProxyAPIError("Сервис моделей вернул некорректный поток."); }
  };
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      if (done && buffer && !buffer.endsWith("\n")) buffer += "\n";
      let boundary: number;
      while ((boundary = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, boundary).replace(/\r$/, "");
        buffer = buffer.slice(boundary + 1);
        if (!line) {
          if (data.length) {
            const text = data.join("\n"); data = [];
            if (text === "[DONE]") return;
            yield decode(text);
          }
        } else if (line.startsWith("data:")) {
          data.push(line.slice(5).replace(/^ /, ""));
        }
      }
      if (buffer.length + data.reduce((n, line) => n + line.length, 0) > 2_000_000)
        throw new ProxyAPIError("Сервис моделей вернул слишком большой фрагмент.");
      if (done) {
        if (data.length && data.join("\n") !== "[DONE]") yield decode(data.join("\n"));
        return;
      }
    }
  } catch (error) {
    if (error instanceof ProxyAPIError) throw error;
    throw new ProxyAPIError("Поток модели прервался. Запрос не повторён.");
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
}

const outputMessage = z.object({
  type: z.literal("message"),
  content: z.array(z.unknown()).transform((parts) => parts.flatMap((part) => {
    const parsed = z.object({ type: z.literal("output_text"), text: z.string() }).safeParse(part);
    return parsed.success ? [parsed.data] : [];
  })),
});
const responseEvent = z.discriminatedUnion("type", [
  z.object({ type: z.literal("response.output_text.delta"), delta: z.string() }),
  z.object({ type: z.literal("response.refusal.delta"), delta: z.string() }),
  z.object({ type: z.literal("response.completed"), response: z.object({
    status: z.string(),
    output: z.array(z.unknown()).transform((items) => items.flatMap((item) => {
      const parsed = outputMessage.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    })),
  }) }),
  z.object({ type: z.literal("response.incomplete") }),
]);
const eventKind = z.object({ type: z.string() });
function checkError(event: unknown) {
  const parsed = eventKind.safeParse(event);
  if (parsed.success && ["error", "response.failed"].includes(parsed.data.type))
    throw new ProxyAPIError("Модель не завершила ответ. Запрос не повторён.");
  return parsed.success ? parsed.data.type : null;
}

// Billing evidence for unit economics: one line per paid call with the provider's own
// token counts and the wait. Numbers only, never prompts, answers or account data.
const usageFields = z.record(z.string(), z.unknown());
const usageHolder = z.object({
  usage: z.unknown().optional(),
  response: z.object({ usage: z.unknown().optional() }).optional(),
  message: z.object({ usage: z.unknown().optional() }).optional(),
});
function usageMeter(purpose: string, model: string) {
  const started = Date.now();
  const tokens: Record<string, number> = {};
  const add = (usage: unknown, prefix = "") => {
    const fields = usageFields.safeParse(usage);
    if (!fields.success) return;
    for (const [key, value] of Object.entries(fields.data)) {
      if (typeof value === "number") tokens[prefix + key] = value;
      else if (!prefix) add(value, `${key}.`);
    }
  };
  return {
    // Later frames carry the running totals, so they replace earlier counts.
    read(event: unknown) {
      const holder = usageHolder.safeParse(event);
      if (!holder.success) return;
      add(holder.data.message?.usage);
      add(holder.data.response?.usage);
      add(holder.data.usage);
    },
    report(outcome: "complete" | "interrupted") {
      console.info("Model usage", JSON.stringify({ purpose, model, outcome, ms: Date.now() - started, ...tokens }));
    },
  };
}
type Meter = ReturnType<typeof usageMeter>;
async function* metered<T>(source: AsyncIterable<T>, meter: Meter): AsyncGenerator<T> {
  let outcome: "complete" | "interrupted" = "interrupted";
  try {
    for await (const event of source) { meter.read(event); yield event; }
    outcome = "complete";
  } finally { meter.report(outcome); }
}
// `purpose` names the step in the usage line; it is not sent to the provider.
type ProviderOptions = gateway.CallOptions & { purpose?: string };
function metering(payload: { model: string }, options: ProviderOptions) {
  const { purpose = "unnamed", ...call } = options;
  return { call, meter: usageMeter(purpose, payload.model) };
}

type IntentRequest = Parameters<typeof gateway.streamResponse<typeof PRODUCTION_MODELS.intent>>[0];
type FactsRequest = Parameters<typeof gateway.streamResponse<typeof PRODUCTION_MODELS.facts>>[0];
export async function streamResponse(payload: IntentRequest | FactsRequest, options: ProviderOptions = {}) {
  const { call, meter } = metering(payload, options);
  if (!usesProxyAPI()) return metered(await gateway.streamResponse(payload, call), meter);
  const response = await proxyRequest("responses", { ...payload, stream: true }, call.signal);
  return metered((async function* () {
    for await (const raw of proxyEvents(response)) {
      const kind = checkError(raw);
      meter.read(raw);
      if (!kind || !["response.output_text.delta", "response.refusal.delta", "response.completed", "response.incomplete"].includes(kind)) continue;
      const parsed = responseEvent.safeParse(raw);
      if (!parsed.success) throw new ProxyAPIError("Некорректный ответ сервиса моделей.");
      yield parsed.data;
    }
  })(), meter);
}

type StoryRequest = Parameters<typeof gateway.streamMessage<typeof PRODUCTION_MODELS.story>>[0];
export async function streamMessage(payload: StoryRequest, options: ProviderOptions = {}) {
  const { call, meter } = metering(payload, options);
  if (!usesProxyAPI()) return metered(await gateway.streamMessage(payload, call), meter);
  const response = await proxyRequest("messages", { ...payload, stream: true }, call.signal);
  return metered((async function* () {
    for await (const event of proxyEvents(response)) { checkError(event); yield event; }
  })(), meter);
}

const chatResponse = z.object({ choices: z.array(z.object({
  finish_reason: z.string().nullable(),
  message: z.object({ content: z.string().nullable() }),
})) });
type MemoryRequest = Parameters<typeof gateway.generateChatCompletion<typeof PRODUCTION_MODELS.memory>>[0];
type MetadataRequest = Parameters<typeof gateway.generateChatCompletion<typeof PRODUCTION_MODELS.metadata>>[0];
export async function generateChatCompletion(payload: MemoryRequest | MetadataRequest, options: ProviderOptions = {}) {
  const { call, meter } = metering(payload, options);
  let outcome: "complete" | "interrupted" = "interrupted";
  try {
    if (!usesProxyAPI()) {
      const result = await gateway.generateChatCompletion(payload, call);
      meter.read(result); outcome = "complete";
      return result;
    }
    const response = await proxyRequest("chat/completions", { ...payload, stream: false }, call.signal);
    let body: unknown;
    try { body = await response.json(); }
    catch { throw new ProxyAPIError("Сервис моделей вернул некорректный ответ."); }
    meter.read(body);
    const parsed = chatResponse.safeParse(body);
    if (!parsed.success) throw new ProxyAPIError("Сервис моделей вернул некорректный ответ.");
    outcome = "complete";
    return parsed.data;
  } finally { meter.report(outcome); }
}

const chatChunk = z.object({ choices: z.array(z.object({
  delta: z.object({ content: z.string().nullish() }),
  finish_reason: z.string().nullish(),
})) });
const chatFailure = z.object({ error: z.record(z.string(), z.unknown()) });
type ParentRequest = Parameters<typeof gateway.streamChatCompletion<typeof PRODUCTION_MODELS.parent>>[0];
export async function streamChatCompletion(payload: ParentRequest, options: ProviderOptions = {}) {
  const { call, meter } = metering(payload, options);
  if (!usesProxyAPI()) return metered(await gateway.streamChatCompletion(payload, call), meter);
  const response = await proxyRequest("chat/completions", { ...payload, stream: true }, call.signal);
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

// Read-only deployment preflight; no inference, paid probes or automatic replacements.
export async function checkProxyAPIModels() {
  if (!usesProxyAPI()) throw new ProxyAPIError("Для ВМ выберите AI_PROVIDER=proxyapi.", "not_started");
  const response = await proxyRequest("models");
  const catalog = z.object({ data: z.array(z.object({ id: z.string() })) }).parse(await response.json());
  const available = new Set(catalog.data.map((model) => model.id));
  const missing = PROXYAPI_MODELS.filter((model) => !available.has(model));
  if (missing.length) throw new ProxyAPIError(`В каталоге ключа отсутствуют модели: ${missing.join(", ")}`, "not_started");
}
