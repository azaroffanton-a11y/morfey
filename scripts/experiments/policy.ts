// Offline experiment policy: never imported by the running app.
export const TEST_MODELS = {
  judge: "anthropic/claude-haiku-5-5",
  authors: ["anthropic/claude-sonnet-5-5", "anthropic/claude-opus-5-5"],
} as const;

// Experimental selection never changes the production author; the default is that author.
export function testAuthor(option?: string): (typeof TEST_MODELS.authors)[number] {
  if (option === undefined) return "anthropic/claude-sonnet-5-5";
  const model = TEST_MODELS.authors.find((candidate) => candidate === option);
  if (!model) throw new Error("The author must be an allowed Sonnet or Opus model");
  return model;
}

// A test evening: who plays the child and who judges. The production models of the
// evening itself (live voice, orchestrator, author) are called through production code.
export const EVENING_MODELS = {
  childVoice: "anthropic/claude-haiku-5-5",
  childJudge: "anthropic/claude-haiku-5-5",
  screenwriter: "anthropic/claude-sonnet-5-5",
  // Another model than the screenwriter's: the decision must not be the same reader twice.
  arbiter: "anthropic/claude-opus-5-5",
  editor: "anthropic/claude-opus-5-5",
} as const;
// One evening and one story per check (owner, 2 Dec 2026).
export const EVENING_LIMITS = { childTurns: 15, quietNudges: 2 } as const;

export function assertTestModel(model: string): void {
  const allowed: readonly string[] = [TEST_MODELS.judge, ...TEST_MODELS.authors];
  if (!allowed.includes(model)) throw new Error(`Model not allowed in experiments: ${model}`);
}

export function reserveRun(estimates: readonly number[], budget: number): number {
  if (!Number.isFinite(budget) || budget <= 0) throw new Error("Invalid budget");
  if (estimates.length > 2) throw new Error("At most two paid requests per run");
  if (estimates.some((cost) => !Number.isFinite(cost) || cost < 0)) throw new Error("Invalid estimate");
  const total = estimates.reduce((sum, cost) => sum + cost, 0);
  if (total > budget) throw new Error(`Estimated ${total} credits exceeds budget ${budget}`);
  return total;
}