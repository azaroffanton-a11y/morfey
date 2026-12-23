import { z } from "zod";
import { generateChatCompletion } from "./model-provider.server";
import type { SelectedStoryFacts } from "./world-context";

export const FACT_SELECTOR_MODEL = "google/gemini-3.1-flash-lite" as const;

// Owner-approved fact selector brief (23 Dec 2026, 20:45 UTC): splits confirmed real-life facts
// against tonight's accepted spark into disjoint truth boundaries (guards) and optional strokes.
export const FACT_SELECTOR_SYSTEM = `Ты отбираешь факты о настоящей жизни ребёнка для автора сказки.
На вход приходят:
— currentStory: принятый зачин сегодняшнего вечера (и spokenBridge, если есть).
— facts: список подтверждённых фактов о ребёнке (без имени и возраста).

Распредели нужные факты по двум непересекающимся спискам и верни только JSON:
{"guards": ["..."], "optional": ["..."]}

Правила:
1. guards — только устойчивая правда, которую автор не может нарушать: кто есть в семье, друзья, знакомые и питомцы вместе с их возрастом и особенностями, а также ограничения и личные особенности самого ребёнка. Если к человеку добавлена отдельная деталь, в guards сохрани самого человека с его особенностями, а отдельную деталь проверь для optional.
2. optional — только короткие фрагменты, прямо работающие на искру текущего зачина (currentStory):
   — оставляй занятия, вещи и детали, которые напрямую относятся к теме или действию зачина;
   — из составного факта бери только уместную часть;
   — место или локацию включай при совпадении масштаба среды зачина или среды перехода;
   — если зачин слишком общий или пустой, верни "optional": [].
3. Факты, которые не подходят ни под guards, ни под optional, просто опускай. Каждый пункт опирается только на входные facts и попадает не более чем в один список. Пустой список — нормальный ответ.`;

const selectionSchema = z.object({
  guards: z.array(z.string()),
  optional: z.array(z.string()),
});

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
  const checked = selectionSchema.parse(value);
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
    const response = await generateChatCompletion(
      {
        model: FACT_SELECTOR_MODEL,
        max_tokens: 8192,
        temperature: 0.1,
        reasoning_effort: "low",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: FACT_SELECTOR_SYSTEM },
          {
            role: "user",
            content: JSON.stringify({ currentStory, facts: input }),
          },
        ],
      },
      options,
    );
    const choice = response.choices[0];
    if (choice?.finish_reason !== "stop" || !choice.message.content)
      throw new Error(
        `Fact selection response incomplete (finish_reason=${choice?.finish_reason ?? "none"}, content=${choice?.message.content ? "present" : "empty"})`,
      );
    const selected = parseSelectedFacts(choice.message.content);
    return {
      ...selected,
      input,
      dropped: droppedFacts(input, selected),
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