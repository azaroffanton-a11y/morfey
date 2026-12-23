import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  FACT_SELECTOR_MODEL,
  FACT_SELECTOR_SYSTEM,
  droppedFacts,
  parseSelectedFacts,
  selectStoryFacts,
} from "./story-facts.server";

const mocks = vi.hoisted(() => ({
  completion: vi.fn(),
}));

vi.mock("./model-provider.server", () => ({
  generateChatCompletion: mocks.completion,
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

  it("calls the lightweight JSON model with the approved prompt and reports dropped facts", async () => {
    mocks.completion.mockResolvedValue({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              guards: ["Есть дедушка"],
              optional: ["дача"],
            }),
          },
        },
      ],
    });
    const currentStory = { acceptedOffer: "Сказка про лесную тропу", spokenBridge: ["Ветки шуршат."] };
    const facts = ["Дедушка — учёный", "Есть квадроцикл на даче", "Есть калькулятор"];
    const result = await selectStoryFacts(currentStory, facts, { runId: "run-1" });

    expect(mocks.completion).toHaveBeenCalledTimes(1);
    const [payload, opts] = mocks.completion.mock.calls[0] ?? [];
    expect(payload.model).toBe(FACT_SELECTOR_MODEL);
    expect(payload.max_tokens).toBe(8192);
    expect(payload.messages[0].content).toBe(FACT_SELECTOR_SYSTEM);
    expect(JSON.parse(payload.messages[1].content)).toEqual({ currentStory, facts });
    expect(opts).toEqual({ runId: "run-1" });
    expect(result).toEqual({
      guards: ["Есть дедушка"],
      optional: ["дача"],
      input: facts,
      dropped: droppedFacts(facts, { guards: ["Есть дедушка"], optional: ["дача"] }),
      status: "selected",
    });
  });

  it("falls back to empty selection on provider failure or invalid JSON without throwing", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.completion.mockResolvedValueOnce({
      choices: [{ finish_reason: "stop", message: { content: "сломанный ответ" } }],
    });
    const facts = ["Есть калькулятор", "Есть сейф"];
    const result = await selectStoryFacts({ request: "Про море" }, facts);
    expect(result.status).toBe("fallback");
    expect(result.guards).toEqual([]);
    expect(result.optional).toEqual([]);
    expect(result.dropped).toEqual(facts);
    expect(result.error).toBeTruthy();
    spy.mockRestore();
  });

  it("includes finish_reason in fallback error when response is truncated", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.completion.mockResolvedValueOnce({
      choices: [{ finish_reason: "length", message: { content: "" } }],
    });
    const result = await selectStoryFacts({ request: "Про море" }, ["Есть сейф"]);
    expect(result.status).toBe("fallback");
    expect(result.error).toContain("finish_reason=length");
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