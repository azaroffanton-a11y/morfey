import { generateResponse } from "@lovable.dev/ai-gateway";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  knowledgeCategory,
  knowledgeContext,
  KNOWLEDGE_RULES,
  type ParentCommand,
} from "./knowledge";
import type { UniverseState } from "./types";
const extracted = z
  .object({
    tags: z
      .array(
        z.object({ category: knowledgeCategory, text: z.string().trim().min(1).max(300) }).strict(),
      )
      .max(12),
  })
  .strict();
export async function extractKnowledge(
  input: string,
  world: UniverseState | null,
  command?: ParentCommand,
  signal?: AbortSignal,
) {
  const response = await generateResponse(
    {
      model: "openai/gpt-6-astra",
      instructions: `Извлеки краткие самостоятельные теги памяти на русском, без #, максимум 12. ${KNOWLEDGE_RULES} ${command ? `Выполни только команду родителя «${command.label}». Категория ${command.category}; world допускает character,location,artifact. Сохрани смысл, имя и свойства, не придумывай новые факты. Если описание неоднозначно или пусто, tags=[].` : "Извлеки только явно сообщённые ребёнком реальные интересы/факты и явно выбранные, названные или принятые им сказочные сущности. Не извлекай предложения Сферы без согласия ребёнка, метафоры, вопросы, бытовые места как сказочные, выдуманные биографические сведения. Не сохраняй чувствительную информацию. Не меняй имя или возраст по голосовой догадке. При сомнении tags=[]."}`,
      input: [
        {
          role: "user",
          content: JSON.stringify({
            currentKnowledge: world ? knowledgeContext(world) : null,
            sourceText: input,
          }),
        },
      ],
      reasoning: { effort: "low" },
      max_output_tokens: 2048,
      text: {
        format: {
          type: "json_schema",
          name: "knowledge_tags",
          strict: true,
          schema: {
            type: "object",
            properties: {
              tags: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    category: {
                      type: "string",
                      enum: ["fact", "interest", "character", "location", "artifact"],
                    },
                    text: { type: "string" },
                  },
                  required: ["category", "text"],
                  additionalProperties: false,
                },
              },
            },
            required: ["tags"],
            additionalProperties: false,
          },
        },
      },
    },
    signal ? { signal } : {},
  );
  if (response.status !== "completed") throw new Error("Не удалось завершить обработку команды.");
  const text = response.output
    .flatMap((i) =>
      i.type === "message"
        ? i.content.flatMap((p) => (p.type === "output_text" ? [p.text] : []))
        : [],
    )
    .join("");
  const result = extracted.parse(JSON.parse(text));
  const allowed = command
    ? command.category === "world"
      ? ["character", "location", "artifact"]
      : [command.category]
    : ["fact", "interest", "character", "location", "artifact"];
  const existing = world ? knowledgeContext(world) : null;
  const known = new Set(
    [
      ...(existing?.childFacts ?? []),
      ...(existing?.universeTags ?? []),
      ...(!command ? (existing?.removed ?? []) : []),
    ].map((t) => `${t.category}:${t.text.toLocaleLowerCase("ru")}`),
  );
  return result.tags
    .filter((t) => allowed.includes(t.category))
    .filter((t) => {
      const key = `${t.category}:${t.text.toLocaleLowerCase("ru")}`;
      if (known.has(key)) return false;
      known.add(key);
      return true;
    })
    .map((t) => ({
      ...t,
      key: crypto.randomUUID(),
      deleted: false,
      source: command ? "parent" : "voice",
    }));
}
export async function captureVoiceKnowledge(
  client: SupabaseClient<Database>,
  userId: string,
  runId: string,
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: claimed, error } = await supabaseAdmin
    .from("child_voice_sessions")
    .update({ knowledge_status: "running" })
    .eq("user_id", userId)
    .eq("id", runId)
    .eq("knowledge_status", "pending")
    .neq("status", "active")
    .select("transcript")
    .maybeSingle();
  if (error || !claimed) return;
  try {
    const { worldSchema } = await import("./world-schema");
    const { voiceTranscriptSchema } = await import("./journal");
    const lines = voiceTranscriptSchema.parse(claimed.transcript);
    if (lines.some((l) => l.role === "user" && l.text.trim())) {
      const { data: raw, error: readError } = await client.rpc("read_universe");
      if (readError || !raw) throw new Error("Account data is no longer available");
      const world = raw ? worldSchema.parse({ ...(raw as object), job: null }) : null;
      const tags = await extractKnowledge(
        lines.map((l) => `${l.role === "user" ? "Ребёнок" : "Сфера"}: ${l.text}`).join("\n"),
        world,
      );
      const { error: saveError } = await client.rpc("save_voice_knowledge", {
        p_run: runId,
        p_tags: tags,
      });
      if (saveError) throw saveError;
    }
    await supabaseAdmin
      .from("child_voice_sessions")
      .update({ knowledge_status: "done" })
      .eq("user_id", userId)
      .eq("id", runId);
  } catch {
    await supabaseAdmin
      .from("child_voice_sessions")
      .update({ knowledge_status: "error" })
      .eq("user_id", userId)
      .eq("id", runId);
    throw new Error("Разговор сохранён, но новые теги пока не добавлены.");
  }
}
