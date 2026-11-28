import { childSchema } from "./world-schema";

export type ClearScope = "history" | "world" | "account";

// Stories are journal entries, so clearing the journal removes them and their narration too.
export function clearedScopes(scope: ClearScope): ClearScope[] {
  return scope === "history" ? ["world", "history"] : [scope];
}

export type IdentityField = "name" | "age";

// Reuse the profile constraints; the existing age mutation accepts whole years only.
export function identityChange(field: IdentityField, value: string) {
  const text =
    field === "name"
      ? childSchema.shape.name.parse(value)
      : String(childSchema.shape.age.int().parse(value.trim() ? Number(value) : NaN));
  return { key: `child:${field}`, category: "fact" as const, text, deleted: false };
}
