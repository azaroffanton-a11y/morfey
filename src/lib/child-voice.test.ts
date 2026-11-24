import { describe, expect, it } from "vitest";
import { voiceContext, voiceStartSchema } from "./child-voice";

describe("private caller memory", () => {
  it("keeps original real-life statements and later corrections separately from fictional memory", () => {
    const notes = voiceContext([
      { id: "1", created_at: "2026-11-24T16:00:00Z", caller_text: "У дедушки красные ворота." },
      { id: "2", created_at: "2026-11-25T16:00:00Z", caller_text: "Нет, ворота зелёные." },
    ]);
    expect(notes).toEqual([
      {
        date: "2026-11-24T16:00:00Z",
        statements: "У дедушки красные ворота.",
        source: "caller_report",
      },
      { date: "2026-11-25T16:00:00Z", statements: "Нет, ворота зелёные.", source: "caller_report" },
    ]);
  });
  it("never receives an owner or remembered facts from the browser", () => {
    const input = { type: "app.start", sdp: "offer", token: "a".repeat(30) };
    expect(voiceStartSchema.safeParse(input).success).toBe(true);
    expect(voiceStartSchema.safeParse({ ...input, userId: "another-account" }).success).toBe(false);
    expect(voiceStartSchema.safeParse({ ...input, facts: ["invented"] }).success).toBe(false);
  });
  it("does not invent context from an empty conversation", () => {
    expect(voiceContext([{ id: "1", created_at: "2026-11-24", caller_text: " " }])).toEqual([]);
  });
  it("preserves the terminal CRLF required by voice media negotiation", () => {
    const sdp = "v=0\r\ns=voice\r\n";
    expect(voiceStartSchema.parse({ type: "app.start", sdp, token: "a".repeat(30) }).sdp).toBe(sdp);
  });
});
