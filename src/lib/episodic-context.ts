import { z } from "zod";

// Session creation time dates these notes; evidence remains an original caller quote.
export const contextNoteSchema = z.object({
  text: z.string().trim().min(1).max(300),
  evidence: z.string().trim().min(1).max(300),
});
export type ContextNote = z.infer<typeof contextNoteSchema>;

export function groundedContextNotes(entries: unknown[], sources: string[]): ContextNote[] {
  const seen = new Set<string>();
  return entries.slice(0, 12).flatMap((entry) => {
    const parsed = contextNoteSchema.safeParse(entry);
    if (!parsed.success || !sources.some((source) => source.includes(parsed.data.evidence)))
      return [];
    const key = parsed.data.evidence;
    if (seen.has(key)) return [];
    seen.add(key);
    return [parsed.data];
  });
}
