import { describe, expect, it, vi } from "vitest";

const { streamResponse } = vi.hoisted(() => ({ streamResponse: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ streamResponse }));

import { assessStoryIntent, INTENT_INSTRUCTIONS } from "./story-intent.server";
import { prepareStoryBrief, encodeStoryRequest, decodeStoryRequest } from "./story-brief";

describe("story handoff setting", () => {
  it("links evening warmth to the conversation without prescribing a quiet room and blanket", () => {
    expect(INTENT_INSTRUCTIONS).toContain(
      "Начни с вечернего уюта, тепла и спокойствия, соедини с темой разговора",
    );
    expect(INTENT_INSTRUCTIONS).not.toContain("Начни сразу с тишины комнаты");
  });
});

describe("intent generation without a wonder of its own", () => {
  it("requests only the handoff, without backup lines or wonder, and preserves it in the stored brief", async () => {
    const response = {
      intent: "prepare", ripe: false, confirmation: "Да", offerTurns: [0],
      handoff: "Устраивайся поудобнее.",
    };
    streamResponse.mockResolvedValue((async function* () {
      yield {
        type: "response.completed",
        response: {
          status: "completed",
          output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(response) }] }],
        },
      };
    })());
    const lines = [
      { role: "assistant" as const, text: "Хочешь сказку?" },
      { role: "user" as const, text: "Да" },
    ];
    const decision = await assessStoryIntent(lines, new AbortController().signal, "test-no-wonder");
    const request = streamResponse.mock.calls[0]?.[0];
    expect(request).toBeDefined();
    expect(request.text.format.schema.properties).not.toHaveProperty("wonder");
    expect(request.text.format.schema.required).not.toContain("wonder");
    expect(request.text.format.schema.properties).not.toHaveProperty("rule");
    expect(request.text.format.schema.properties).not.toHaveProperty("waiting");
    expect(request.text.format.schema.required).not.toContain("waiting");
    expect(decision).toMatchObject(response);
    expect(decision.waiting).toEqual([]);
    const brief = prepareStoryBrief(lines, decision.handoff, decision.waiting, [], decision);
    const stored = decodeStoryRequest(encodeStoryRequest(brief));
    expect(stored.confirmation).toBe("Да");
    expect(stored.brief?.handoff).toBe(response.handoff);
    expect(stored.brief?.waiting).toEqual([]);
    expect(stored.brief).not.toHaveProperty("wonder");
    expect(stored.brief?.rule).toBe("");
  });
});