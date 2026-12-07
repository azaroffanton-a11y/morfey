import { describe, expect, it, vi } from "vitest";

const { streamResponse } = vi.hoisted(() => ({ streamResponse: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ streamResponse }));

import { assessStoryIntent } from "./story-intent.server";
import { prepareStoryBrief, encodeStoryRequest, decodeStoryRequest } from "./story-brief";

describe("intent generation without the retired wonder", () => {
  it("does not request wonder and carries a confirmed response through the stored brief", async () => {
    const response = {
      intent: "prepare", ripe: false, confirmation: "Да", offerTurns: [0],
      handoff: "Устраивайся поудобнее.", rule: "Подуешь на шарик — он светится.", waiting: ["Жил-был мальчик."],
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
    expect(request.text.format.schema.required).toContain("rule");
    expect(decision).toEqual(response);
    const brief = prepareStoryBrief(lines, decision.handoff, decision.waiting, [], decision);
    const stored = decodeStoryRequest(encodeStoryRequest(brief));
    expect(stored.confirmation).toBe("Да");
    expect(stored.brief?.waiting).toEqual(["Жил-был мальчик."]);
    expect(stored.brief).not.toHaveProperty("wonder");
    expect(stored.brief?.rule).toBe("Подуешь на шарик — он светится.");
  });
});