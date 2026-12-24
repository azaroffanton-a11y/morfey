import { afterEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ response: vi.fn(), message: vi.fn(), chat: vi.fn(), chatStream: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({
  streamResponse: mocks.response, streamMessage: mocks.message, generateChatCompletion: mocks.chat, streamChatCompletion: mocks.chatStream,
}));
import { PRODUCTION_MODELS } from "./production-models";
import { checkProxyAPIModels, PROXYAPI_MODELS, ProxyAPIError, streamResponse, streamMessage, generateChatCompletion, streamChatCompletion } from "./model-provider.server";
const request = { model: "openai/gpt-5.6-terra" as const, input: "Проверка" };
const useProxy = () => { vi.stubEnv("AI_PROVIDER", "proxyapi"); vi.stubEnv("PROXYAPI_KEY", "test-only-credential"); };
const collect = async (stream: AsyncIterable<unknown>) => { const result: unknown[] = []; for await (const item of stream) result.push(item); return result; };
function sse(frames: unknown[], crlf = false) {
  const bytes = new TextEncoder().encode(frames.map((f) => `data: ${JSON.stringify(f)}\n\n`).join("").replace(/\n/g, crlf ? "\r\n" : "\n"));
  let at = 0;
  return new Response(new ReadableStream({ pull(controller) {
    if (at >= bytes.length) { controller.close(); return; }
    // Split both UTF-8 characters and SSE lines across network chunks.
    controller.enqueue(bytes.slice(at, at + 7)); at += 7;
  } }), { headers: { "Content-Type": "text/event-stream" } });
}
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });
describe("model provider selection and native surfaces", () => {
  it("keeps Lovable as the default and preserves the payload", async () => {
    vi.stubEnv("AI_PROVIDER", ""); const signal = new AbortController().signal;
    const preview = [{ type: "response.output_text.delta", delta: "Да" }];
    mocks.response.mockResolvedValue((async function* () { yield* preview; })());
    expect(await collect(await streamResponse(request, { signal, runId: "correlation", purpose: "intent" }))).toEqual(preview);
    expect(mocks.response).toHaveBeenCalledWith(request, { signal, runId: "correlation" });
  });
  it("reports each call's billed tokens as numbers only", async () => {
    useProxy(); const log = vi.spyOn(console, "info").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(sse([
      { type: "message_start", message: { usage: { input_tokens: 900, output_tokens: 1, cache_read_input_tokens: 300 } } },
      { type: "content_block_delta", delta: { type: "text_delta", text: "Личный текст" } },
      { type: "message_delta", usage: { output_tokens: 1500 } },
    ])));
    await collect(await streamMessage({ model: "anthropic/claude-sonnet-5-5", max_tokens: 100, messages: [{ role: "user", content: "Личный запрос" }] }, { purpose: "story" }));
    expect(log).toHaveBeenCalledTimes(1); expect(log.mock.calls[0]?.[0]).toBe("Model usage");
    const line = String(log.mock.calls[0]?.[1]);
    expect(JSON.parse(line)).toMatchObject({ purpose: "story", model: "anthropic/claude-sonnet-5-5", outcome: "complete", input_tokens: 900, cache_read_input_tokens: 300, output_tokens: 1500 });
    expect(line).not.toContain("Личный"); log.mockRestore();
  });
  it("streams the parent chat answer and its usage from chat completions", async () => {
    useProxy(); const log = vi.spyOn(console, "info").mockImplementation(() => {});
    const fetcher = vi.fn().mockResolvedValue(sse([
      { choices: [{ delta: { content: "Здрав" }, finish_reason: null }] },
      { choices: [{ delta: { content: "ствуйте" }, finish_reason: "stop" }] },
      { choices: [], usage: { prompt_tokens: 9000, completion_tokens: 120, completion_tokens_details: { reasoning_tokens: 0 } } },
    ])); vi.stubGlobal("fetch", fetcher);
    const payload = { model: PRODUCTION_MODELS.parent, max_tokens: 4096, stream_options: { include_usage: true }, messages: [{ role: "user" as const, content: "Проверка" }] };
    const events = await collect(await streamChatCompletion(payload, { purpose: "parent" }));
    expect(events.slice(0, 2)).toEqual([
      { choices: [{ delta: { content: "Здрав" }, finish_reason: null }] },
      { choices: [{ delta: { content: "ствуйте" }, finish_reason: "stop" }] },
    ]);
    expect(fetcher.mock.calls[0]?.[0]).toBe("https://api.proxyapi.ru/v1/chat/completions");
    expect(JSON.parse(fetcher.mock.calls[0]?.[1].body)).toEqual({ ...payload, stream: true });
    expect(JSON.parse(String(log.mock.calls[0]?.[1]))).toMatchObject({ purpose: "parent", prompt_tokens: 9000, completion_tokens: 120, "completion_tokens_details.reasoning_tokens": 0 });
    log.mockRestore();
  });
  it("requires an explicit supported provider", async () => {
    vi.stubEnv("AI_PROVIDER", "invalid");
    await expect(streamResponse(request)).rejects.toThrow("Неизвестная настройка");
    expect(mocks.response).not.toHaveBeenCalled();
  });
  it("never falls back when the VM key is missing", async () => {
    useProxy(); vi.stubEnv("PROXYAPI_KEY", ""); const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    await expect(streamResponse(request)).rejects.toMatchObject({ outcome: "not_started" });
    expect(fetcher).not.toHaveBeenCalled(); expect(mocks.response).not.toHaveBeenCalled();
  });
  it("preserves structured Responses, partial text and completed output across chunk boundaries", async () => {
    useProxy(); const frames = [
      { type: "response.created" },
      { type: "response.output_text.delta", delta: "Да, поехали" },
      { type: "response.completed", response: { status: "completed", output: [
        { type: "reasoning", summary: [] },
        { type: "message", content: [{ type: "output_text", text: "Да, поехали" }] },
      ] } },
    ];
    const fetcher = vi.fn().mockResolvedValue(sse(frames, true)); vi.stubGlobal("fetch", fetcher);
    const payload = { ...request, reasoning: { effort: "none" as const }, text: { format: { type: "json_object" as const } } };
    const events = await collect(await streamResponse(payload));
    expect(events).toHaveLength(2); expect(events[0]).toEqual(frames[1]);
    expect(events[1]).toMatchObject({ response: { output: [{ type: "message", content: [{ type: "output_text", text: "Да, поехали" }] }] } });
    expect(fetcher.mock.calls[0]?.[0]).toBe("https://api.proxyapi.ru/v1/responses");
    expect(JSON.parse(fetcher.mock.calls[0]?.[1].body)).toEqual({ ...payload, stream: true });
  });
  it("preserves native story events, model, reasoning and output budget", async () => {
    useProxy(); const frames = [{ type: "content_block_delta", delta: { type: "text_delta", text: "# Сказка" } }, { type: "message_delta", delta: { stop_reason: "end_turn" } }];
    const fetcher = vi.fn().mockResolvedValue(sse(frames)); vi.stubGlobal("fetch", fetcher);
    const payload = { model: "anthropic/claude-sonnet-5-5" as const, max_tokens: 24000, thinking: { type: "adaptive" as const }, messages: [{ role: "user" as const, content: "Текст" }] };
    expect(await collect(await streamMessage(payload))).toEqual(frames);
    expect(fetcher.mock.calls[0]?.[0]).toBe("https://api.proxyapi.ru/v1/messages");
    expect(JSON.parse(fetcher.mock.calls[0]?.[1].body)).toEqual({ ...payload, stream: true });
  });
  it("preserves Gemini JSON, temperature and output limit", async () => {
    useProxy(); const result = { choices: [{ finish_reason: "stop", message: { content: '{"statements":[]}' } }] };
    const fetcher = vi.fn().mockResolvedValue(Response.json(result)); vi.stubGlobal("fetch", fetcher);
    const payload = { model: "google/gemini-3.8-flash" as const, max_tokens: 8192, temperature: 0.1, reasoning_effort: "low" as const, response_format: { type: "json_object" as const }, messages: [{ role: "user" as const, content: "Проверка" }] };
    expect(await generateChatCompletion(payload)).toEqual(result);
    expect(fetcher.mock.calls[0]?.[0]).toBe("https://api.proxyapi.ru/v1/chat/completions");
    expect(JSON.parse(fetcher.mock.calls[0]?.[1].body)).toEqual({ ...payload, stream: false });
  });
  it.each([401, 402, 403, 429, 502])("does not replay HTTP %s or expose the provider body", async (status) => {
    useProxy(); const fetcher = vi.fn().mockResolvedValue(Response.json({ error: "private provider echo" }, { status })); vi.stubGlobal("fetch", fetcher);
    await expect(streamResponse(request)).rejects.toMatchObject({ httpStatus: status, outcome: status === 502 ? "unknown" : "not_started" });
    expect(fetcher).toHaveBeenCalledTimes(1); expect(mocks.response).not.toHaveBeenCalled();
    await expect(streamResponse(request)).rejects.not.toThrow("private provider echo");
  });
  it("marks ambiguous transport failure unknown without retries", async () => {
    useProxy(); const fetcher = vi.fn().mockRejectedValue(new Error("private transport detail")); vi.stubGlobal("fetch", fetcher);
    await expect(streamResponse(request)).rejects.toMatchObject({ outcome: "unknown" });
    expect(fetcher).toHaveBeenCalledTimes(1); expect(mocks.response).not.toHaveBeenCalled();
  });
  it.each(["error", "response.failed"])("rejects %s stream frames without exposing details", async (type) => {
    useProxy(); vi.stubGlobal("fetch", vi.fn().mockResolvedValue(sse([{ type, error: "private echo" }])));
    await expect(collect(await streamResponse(request))).rejects.toBeInstanceOf(ProxyAPIError);
  });
  it("rejects malformed relevant frames instead of treating them as complete", async () => {
    useProxy(); vi.stubGlobal("fetch", vi.fn().mockResolvedValue(sse([{ type: "response.completed", response: {} }])));
    await expect(collect(await streamResponse(request))).rejects.toThrow("Некорректный ответ");
  });
  it("checks every model the service calls, read-only and without paid generation", async () => {
    expect(new Set(PROXYAPI_MODELS)).toEqual(new Set(Object.values(PRODUCTION_MODELS)));
    useProxy(); const fetcher = vi.fn().mockResolvedValue(Response.json({ data: PROXYAPI_MODELS.map((id) => ({ id })) })); vi.stubGlobal("fetch", fetcher);
    await checkProxyAPIModels(); expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[0]).toBe("https://api.proxyapi.ru/v1/models");
    expect(fetcher.mock.calls[0]?.[1].method).toBe("GET");
  });
  it("stops deployment on missing models, without substitution", async () => {
    useProxy(); vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data: [{ id: "other/model" }] })));
    await expect(checkProxyAPIModels()).rejects.toThrow("anthropic/claude-sonnet-5-5");
  });
});
