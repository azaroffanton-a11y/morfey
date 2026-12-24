import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  FACT_SELECTOR_MODEL,
  FACT_SELECTOR_SYSTEM,
  parseSelectedFacts,
  selectStoryFacts,
} from "./story-facts.server";

const mocks = vi.hoisted(() => ({
  completion: vi.fn(),
}));

vi.mock("./model-provider.server", () => ({
  streamResponse: mocks.completion,
}));

beforeEach(() => {
  vi.resetAllMocks();
});

describe("story fact selector", () => {
  it("parses plain, fenced and array-wrapped JSON responses and trims duplicates", () => {
    expect(
      parseSelectedFacts(
        JSON.stringify({
          guards: [" Есть дедушка ", "Есть дедушка", ""],
          optional: ["дача", "  "],
        }),
      ),
    ).toEqual({
      guards: ["Есть дедушка"],
      optional: ["дача"],
    });

    expect(
      parseSelectedFacts('```json\n{"guards":["Есть кошка"],"optional":[]}\n```'),
    ).toEqual({
      guards: ["Есть кошка"],
      optional: [],
    });

    expect(
      parseSelectedFacts('[{"guards":[],"optional":["фонарик"]}]'),
    ).toEqual({
      guards: [],
      optional: ["фонарик"],
    });

    expect(
      parseSelectedFacts(
        JSON.stringify({
          guards: ["Есть младший брат Лёва, 1,5 года, не умеет говорить", "Есть фонарик"],
          optional: ["есть фонарик", "дача"],
        }),
      ),
    ).toEqual({
      guards: ["Есть младший брат Лёва, 1,5 года, не умеет говорить", "Есть фонарик"],
      optional: ["дача"],
    });
  });

  it("rejects malformed selector JSON so callers can fall back safely", () => {
    expect(() => parseSelectedFacts("не json")).toThrow();
    expect(() => parseSelectedFacts('{"guards": "не массив"}')).toThrow();
    expect(() => parseSelectedFacts("{}")).toThrow();
  });

  it("skips the model call when there are no candidate facts", async () => {
    const result = await selectStoryFacts({ request: "Давай про космос" }, ["", "   "]);
    expect(mocks.completion).not.toHaveBeenCalled();
    expect(result).toEqual({
      guards: [],
      optional: [],
      input: [],
      dropped: [],
      status: "empty",
    });
  });

  it("uses the approved Responses model and keeps source-based skip diagnostics", async () => {
    const facts = ["Дедушка — учёный", "Есть квадроцикл на даче", "Есть калькулятор"];
    completed({ decisions: [
      { fact: facts[0], role: "guard", text: "Дедушка" },
      { fact: facts[1], role: "optional", text: "даче" },
      { fact: facts[2], role: "skip", text: "" },
    ] });
    const currentStory = { acceptedOffer: "Сказка про лесную тропу", spokenBridge: ["Ветки шуршат."] };
    const result = await selectStoryFacts(currentStory, facts, { runId: "run-1" });
    expect(mocks.completion).toHaveBeenCalledTimes(1);
    const [payload, opts] = mocks.completion.mock.calls[0] ?? [];
    expect(payload.model).toBe("openai/gpt-5.6-terra");
    expect(payload.model).toBe(FACT_SELECTOR_MODEL);
    expect(payload.reasoning).toEqual({ effort: "none" });
    expect(payload.instructions).toBe(FACT_SELECTOR_SYSTEM);
    expect(payload.text.format).toMatchObject({ type: "json_schema", strict: true });
    expect(payload.text.format.schema.properties.decisions.items.required).toEqual(["fact", "role", "text"]);
    expect(JSON.parse(payload.input[0].content)).toEqual({ currentStory, facts });
    expect(opts).toEqual({ runId: "run-1", purpose: "facts" });
    expect(result).toEqual({
      guards: ["Дедушка"], optional: ["даче"], input: facts,
      dropped: ["Есть калькулятор"], status: "selected",
    });
  });

  it("preserves family characteristics and removes cross-list duplicates", () => {
    expect(parseSelectedFacts(JSON.stringify({ decisions: [
      { fact: "Есть брат Лёва, 1,5 года, не говорит", role: "guard", text: "Есть брат Лёва, 1,5 года, не говорит" },
      { fact: "Второе описание", role: "optional", text: "есть брат лёва, 1,5 года, не говорит" },
      { fact: "Играет в шахматы", role: "skip", text: "" },
    ] }))).toEqual({ guards: ["Есть брат Лёва, 1,5 года, не говорит"], optional: [] });
  });

  it("accepts an explicit skip for every fact with empty optional", async () => {
    completed({ decisions: [{ fact: "Играет в шахматы", role: "skip", text: "" }] });
    expect(await selectStoryFacts(null, ["Играет в шахматы"])).toEqual({
      input: ["Играет в шахматы"], dropped: ["Играет в шахматы"], guards: [], optional: [], status: "selected",
    });
  });

  it.each([
    { decisions: [] },
    { decisions: [{ fact: "Чужой факт", role: "skip", text: "" }] },
    { decisions: [{ fact: "Есть сейф", role: "guard", text: "" }] },
    { decisions: [{ fact: "Есть сейф", role: "skip", text: "сейф" }] },
    { decisions: [{ fact: "Есть сейф", role: "unknown", text: "" }] },
    { decisions: [
      { fact: "Есть сейф", role: "skip", text: "" },
      { fact: "Есть сейф", role: "optional", text: "сейф" },
    ] },
  ])("falls back for incomplete, duplicate or invalid decisions: %j", async (output) => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    completed(output);
    const result = await selectStoryFacts({ request: "Про море" }, ["Есть сейф"]);
    expect(result.status).toBe("fallback");
    expect(result.guards).toEqual([]);
    expect(result.optional).toEqual([]);
    expect(result.dropped).toEqual(["Есть сейф"]);
    spy.mockRestore();
  });

  it("falls back on provider failure without replay", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.completion.mockRejectedValueOnce(new Error("provider failed"));
    const result = await selectStoryFacts(null, ["Есть сейф"]);
    expect(result.status).toBe("fallback");
    expect(mocks.completion).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it("does not accept partial text without response.completed", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.completion.mockResolvedValueOnce((async function* () {
      yield { type: "response.output_text.delta", delta: '{"decisions":[]}' };
      yield { type: "response.incomplete" };
    })());
    const result = await selectStoryFacts(null, ["Есть сейф"]);
    expect(result.status).toBe("fallback");
    expect(result.error).toContain("no completed output");
    spy.mockRestore();
  });

  it("rethrows when aborted by caller signal", async () => {
    const controller = new AbortController();
    controller.abort();
    mocks.completion.mockRejectedValueOnce(new Error("aborted"));
    await expect(
      selectStoryFacts({ request: "Про море" }, ["Есть сейф"], { signal: controller.signal }),
    ).rejects.toThrow("aborted");
  });
});

function completed(output: unknown) {
  mocks.completion.mockResolvedValueOnce((async function* () {
    yield { type: "response.completed", response: { status: "completed", output: [
      { type: "message", content: [{ type: "output_text", text: JSON.stringify(output) }] },
    ] } };
  })());
}
