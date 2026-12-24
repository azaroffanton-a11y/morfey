import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  PARENT_CHAT_WINDOW,
  PARENT_VOICE_SESSIONS,
  parentConversationInput,
  readRecentParentMessages,
  readRecentVoiceDialogue,
} from "./parent-chat.server";

// Answers like the database: rows newest first, cut to the requested limit.
function account(rows: unknown[]) {
  const asked: { table?: string; newestFirst: boolean[]; limit?: number } = { newestFirst: [] };
  const query = {
    select: () => query,
    eq: () => query,
    order: (_column: string, options?: { ascending?: boolean }) => {
      asked.newestFirst.push(options?.ascending === false);
      return query;
    },
    limit: (count: number) => {
      asked.limit = count;
      return Promise.resolve({ data: rows.slice(0, count), error: null });
    },
  };
  const client = {
    from: (table: string) => {
      asked.table = table;
      return query;
    },
  } as unknown as SupabaseClient<Database>;
  return { client, asked };
}

describe("Parent chat window", () => {
  it("gives the answer the 20 newest messages, oldest first, opening with the parent", async () => {
    // 25 messages, newest first: m25 (parent) … m1; even numbers are Morfey's answers.
    const rows = Array.from({ length: 25 }, (_, index) => {
      const number = 25 - index;
      return {
        client_id: `m${number}`,
        role: number % 2 ? "user" : "assistant",
        parts: [{ type: "text", text: `Сообщение ${number}` }],
        created_at: `2026-12-${String(number).padStart(2, "0")}T18:00:00Z`,
      };
    });
    const { client, asked } = account(rows);
    const messages = await readRecentParentMessages(client, "owner");
    expect(PARENT_CHAT_WINDOW).toBe(20);
    expect(asked).toEqual({ table: "parent_chat_messages", newestFirst: [true, true], limit: 20 });
    expect(messages.map((message) => message.id)).toEqual(
      Array.from({ length: 20 }, (_, index) => `m${index + 6}`),
    );
    // m6 is an answer whose question fell outside the window.
    const input = parentConversationInput(messages);
    expect(input[0]).toEqual({ role: "user", content: "Сообщение 7" });
    expect(input.at(-1)).toEqual({ role: "user", content: "Сообщение 25" });
    expect(input).toHaveLength(19);
  });

  it("gives the answer the 3 newest calls with the child, oldest first", async () => {
    const rows = [5, 4, 3, 2, 1].map((number) => ({
      created_at: `2026-12-0${number}T18:00:00Z`,
      transcript: [{ role: "user", text: `Разговор ${number}`, createdAt: `2026-12-0${number}T18:00:00Z` }],
    }));
    const { client, asked } = account(rows);
    const dialogue = await readRecentVoiceDialogue(client, "owner");
    expect(PARENT_VOICE_SESSIONS).toBe(3);
    expect(asked).toEqual({ table: "child_voice_sessions", newestFirst: [true, true], limit: 3 });
    expect(dialogue.map((turn) => turn.text)).toEqual(["Разговор 3", "Разговор 4", "Разговор 5"]);
  });
});
