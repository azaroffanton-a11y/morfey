import { z } from "zod";
import { streamResponse } from "./model-provider.server";
import { PRODUCTION_MODELS } from "./production-models";
import type { SelectedStoryFacts } from "./world-context";

export const FACT_SELECTOR_MODEL = PRODUCTION_MODELS.facts;

// Owner-approved selector (24 Dec 2026, 06:34 UTC): one explicit decision per fact.
export const FACT_SELECTOR_SYSTEM = `Ты отбираешь факты о настоящей жизни ребёнка для автора сказки.
На вход приходят:
— currentStory: принятый зачин сегодняшнего вечера (и spokenBridge, если есть).
— facts: список подтверждённых фактов о ребёнке (без имени и возраста).

Для каждого факта из facts верни решение в JSON:
{"decisions": [{"fact": "...", "role": "guard|optional|skip", "text": "..."}]}

Правила:
1. skip — решение по умолчанию для большинства фактов. Ставь skip всему, что не относится к составу семьи, друзьям, питомцам или ограничениям и не работает прямо на искру currentStory.
2. guard — только кто есть в семье, друзья, знакомые и питомцы вместе с их возрастом и особенностями, а также постоянные ограничения самого ребёнка. Хобби, занятия, поездки, вещи и места сюда не входят. Если в факте о человеке есть отдельная деталь, в guard оставь самого человека с его особенностями, а деталь оцени отдельно в text (или пропусти).
3. optional — только короткие фрагменты, прямо работающие на тему или действие текущего зачина (currentStory). Из составного факта бери только уместную часть. Место или локацию включай только при совпадении масштаба среды зачина или среды перехода. Если зачин слишком общий или пустой, не ставь optional ни одному факту.
4. Поле text заполняй только коротким точным фрагментом из входного fact (для skip оставляй пустую строку). Ничего не выдумывай.`;

const selectionSchema = z.object({
  guards: z.array(z.string()),
  optional: z.array(z.string()),
});

const decisionsSchema = z.object({
  decisions: z.array(z.object({
    fact: z.string(),
    role: z.enum(["guard", "optional", "skip"]),
    text: z.string(),
  }).strict()),
}).strict();

function parseDecisions(raw: string, input?: string[]) {
  const { decisions } = decisionsSchema.parse(JSON.parse(raw));
  if (input) {
    const seen = new Set<string>();
    for (const decision of decisions) {
      if (!input.includes(decision.fact) || seen.has(decision.fact))
        throw new Error("Fact selection has unknown or duplicate facts");
      seen.add(decision.fact);
      if (decision.role === "skip" ? decision.text !== "" : !decision.text.trim())
        throw new Error("Fact selection has invalid decision text");
    }
    if (seen.size !== input.length)
      throw new Error("Fact selection is missing decisions");
  }
  return decisions;
}

const cleanList = (items: string[]) => [
  ...new Set(items.map((item) => item.trim()).filter(Boolean)),
];

export function parseSelectedFacts(raw: string): SelectedStoryFacts {
  const parsed: unknown = JSON.parse(
    raw.trim().replace(/^```(?:json)?\s*|\s*```$/gu, ""),
  );
  const value = Array.isArray(parsed)
    ? parsed.find((entry) => entry !== null && typeof entry === "object" && !Array.isArray(entry))
    : parsed;
  const checked = value && typeof value === "object" && "decisions" in value
    ? (() => {
        const decisions = parseDecisions(JSON.stringify(value));
        return {
          guards: decisions.filter((item) => item.role === "guard").map((item) => item.text),
          optional: decisions.filter((item) => item.role === "optional").map((item) => item.text),
        };
      })()
    : selectionSchema.parse(value);
  const guards = cleanList(checked.guards);
  const guardKeys = new Set(guards.map((item) => item.toLocaleLowerCase("ru")));
  const optional = cleanList(checked.optional).filter(
    (item) => !guardKeys.has(item.toLocaleLowerCase("ru")),
  );
  return { guards, optional };
}

export type FactSelectionResult = SelectedStoryFacts & {
  input: string[];
  dropped: string[];
  status: "selected" | "empty" | "fallback";
  error?: string;
};

export function droppedFacts(input: string[], selected: SelectedStoryFacts) {
  const kept = new Set(
    [...selected.guards, ...selected.optional].map((item) => item.toLocaleLowerCase("ru")),
  );
  return input.filter((item) => !kept.has(item.toLocaleLowerCase("ru")));
}

export async function selectStoryFacts(
  currentStory: Record<string, unknown> | null,
  facts: string[],
  options: { runId?: string; signal?: AbortSignal } = {},
): Promise<FactSelectionResult> {
  const input = cleanList(facts);
  if (!input.length) {
    return { guards: [], optional: [], input: [], dropped: [], status: "empty" };
  }
  try {
    const stream = await streamResponse(
      {
        model: FACT_SELECTOR_MODEL,
        reasoning: { effort: "none" },
        instructions: FACT_SELECTOR_SYSTEM,
        input: [{ role: "user", content: JSON.stringify({ currentStory, facts: input }) }],
        text: {
          format: {
            type: "json_schema",
            name: "story_fact_decisions",
            strict: true,
            schema: {
              type: "object",
              additionalProperties: false,
              properties: {
                decisions: {
                  type: "array",
                  items: {
                    type: "object",
                    additionalProperties: false,
                    properties: {
                      fact: { type: "string", enum: input },
                      role: { type: "string", enum: ["guard", "optional", "skip"] },
                      text: { type: "string" },
                    },
                    required: ["fact", "role", "text"],
                  },
                },
              },
              required: ["decisions"],
            },
          },
        },
      },
      { ...options, purpose: "facts" },
    );
    let result: string | undefined;
    for await (const event of stream) {
      if (event.type === "response.completed" && event.response.status === "completed") {
        result = event.response.output.flatMap((item) => item.type === "message"
          ? item.content.flatMap((part) => part.type === "output_text" ? [part.text] : [])
          : []).join("");
      }
    }
    options.signal?.throwIfAborted();
    if (!result) throw new Error("Fact selection response incomplete (no completed output)");
    const decisions = parseDecisions(result, input);
    const selected = parseSelectedFacts(result);
    return {
      ...selected,
      input,
      dropped: decisions.filter((item) => item.role === "skip").map((item) => item.fact),
      status: "selected",
    };
  } catch (error) {
    if (options.signal?.aborted) throw error;
    const message = error instanceof Error ? error.message : "unknown";
    console.error("Story fact selection unavailable, continuing with identity only", message);
    return {
      guards: [],
      optional: [],
      input,
      dropped: input,
      status: "fallback",
      error: message,
    };
  }
}