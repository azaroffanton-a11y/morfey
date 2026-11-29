// Offline experiment policy: never imported by the running app.
export const TEST_MODELS = {
  judge: "anthropic/claude-haiku-5-5",
  authors: ["anthropic/claude-sonnet-5-5", "anthropic/claude-opus-5-5"],
} as const;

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