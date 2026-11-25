import { describe, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { readRecentVoiceDialogue } from "./child-voice.server";

vi.mock("./parent-chat.server", () => ({ readParentMessages: async () => [] }));
describe("authenticated question history", () => {
  it("loads only the owner's recent provider dialogue, preserving both roles without promoting Sphere words to facts", async () => {
    const fetcher = vi.fn(
      async (_input: RequestInfo | URL) =>
        new Response(
          JSON.stringify([
            {
              id: "new",
              created_at: "2026-11-25T16:00:00Z",
              transcript: [
                {
                  role: "assistant",
                  text: "Что ты любишь изобретать?",
                  createdAt: "2026-11-25T16:00:01Z",
                },
                { role: "user", text: "Космические корабли.", createdAt: "2026-11-25T16:00:02Z" },
              ],
            },
            {
              id: "old",
              created_at: "2026-11-24T16:00:00Z",
              transcript: [
                {
                  role: "assistant",
                  text: "Какая у тебя любимая игрушка?",
                  createdAt: "2026-11-24T16:00:01Z",
                },
              ],
            },
          ]),
          { headers: { "Content-Type": "application/json" } },
        ),
    );
    const client = createClient<Database>("https://test.invalid", "test-publishable", {
      auth: { persistSession: false },
      global: { fetch: fetcher },
    });
    const result = await readRecentVoiceDialogue(client, "owner-account");
    const call = vi.mocked(fetcher).mock.calls[0];
    if (!call) throw new Error("No history query");
    const url = new URL(String(call[0]));
    expect(url.searchParams.get("user_id")).toBe("eq.owner-account");
    expect(url.searchParams.get("limit")).toBe("8");
    expect(result.map((entry) => entry.id)).toEqual(["old", "new"]);
    expect(result[1]?.source).toBe("dialogue_only");
    expect(result[1]?.lines).toEqual([
      { role: "assistant", text: "Что ты любишь изобретать?" },
      { role: "user", text: "Космические корабли." },
    ]);
    expect(result[1]).not.toHaveProperty("statements");
  });
  it("never reconstructs missing Sphere speech from legacy caller-only sessions", async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(
          JSON.stringify([
            { id: "legacy", created_at: "2026-11-24T16:00:00Z", transcript: [] },
            {
              id: "invalid",
              created_at: "2026-11-25T16:00:00Z",
              transcript: [{ role: "assistant", text: "invented" }],
            },
          ]),
          { headers: { "Content-Type": "application/json" } },
        ),
    );
    const client = createClient<Database>("https://test.invalid", "test-publishable", {
      auth: { persistSession: false },
      global: { fetch: fetcher },
    });
    expect(await readRecentVoiceDialogue(client, "owner-account")).toEqual([]);
  });
});
