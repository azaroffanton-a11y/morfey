// What every bench script shares: one model answer read to its end, and the account's
// sources read exactly as the app reads them. Offline only: never imported by the app.
import { createClient } from "@supabase/supabase-js";
import { streamMessage } from "@lovable.dev/ai-gateway";
import { readVoiceSources } from "../../src/lib/child-voice.server";
import type { EVENING_MODELS } from "./policy";

export type BenchModel = (typeof EVENING_MODELS)[keyof typeof EVENING_MODELS];

// One model answer, read to its end; no retry and no fallback model.
export async function ask(model: BenchModel, system: string, user: string, maxTokens: number) {
  const stream = await streamMessage(
    { model, max_tokens: maxTokens, system, messages: [{ role: "user", content: user }] },
    { maxRetries: 0 },
  );
  let text = "";
  for await (const raw of stream) {
    const event = raw as { type?: string; delta?: { type?: string; text?: string } };
    if (event.type === "content_block_delta" && event.delta?.type === "text_delta")
      text += event.delta.text ?? "";
  }
  // An answer cut off by its own reasoning is a failed call, never a silent child.
  if (!text.trim()) throw new Error(`Empty answer from ${model}`);
  return text.trim();
}

// The account's sources exactly as the app reads them, read-only.
export async function readAccount(owner: string) {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !key) throw new Error("Database access is not configured");
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const rows = async (table: string, columns: string, order: string) => {
    const { data, error } = await admin.from(table).select(columns).eq("user_id", owner).order(order);
    if (error) throw new Error(`Cannot read ${table}`);
    return (data ?? []) as unknown as Record<string, unknown>[];
  };
  // The account's world exactly as the app's own read returns it, assembled read-only.
  async function readUniverse() {
    const [profile] = await rows("child_profiles", "data,onboarding_complete", "user_id");
    if (!profile) return null;
    const [tags, voice, stories] = await Promise.all([
      rows("knowledge_tags", "key,category,text,deleted,source,added_at,updated_at", "updated_at"),
      rows("voice_profiles", "data", "user_id"),
      rows("stories", "data,position", "position"),
    ]);
    return {
      child: profile["data"],
      onboardingComplete: profile["onboarding_complete"],
      knowledge: tags.map((tag) => ({
        key: tag["key"],
        category: tag["category"],
        text: tag["text"],
        deleted: tag["deleted"],
        source: tag["source"],
        addedAt: tag["added_at"],
      })),
      voice: voice[0]?.["data"] ?? { status: "none" },
      stories: stories.map((story) => story["data"]),
      characters: [],
      locations: [],
      artifacts: [],
      memory: [],
      lastGeneratedAt: null,
      job: null,
    };
  }
  const reader = new Proxy(admin, {
    get(target, property) {
      if (property === "rpc")
        return async (routine: string) => {
          if (routine !== "read_universe") throw new Error(`A test evening never calls ${routine}`);
          return { data: await readUniverse(), error: null };
        };
      const value = Reflect.get(target, property) as unknown;
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  return readVoiceSources(reader as never, owner);
}
