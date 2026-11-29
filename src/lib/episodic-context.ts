import { z } from "zod";

// Session creation time dates these notes; evidence remains an original caller quote.
export const contextNoteSchema = z.object({
  text: z.string().trim().min(1).max(300),
  evidence: z.string().trim().min(1).max(300),
  // Whether it already happened, holds today or is still awaited; older notes carry none.
  time: z.enum(["past", "now", "ahead"]).optional().catch(undefined),
  // The child's own make-believe: remembered as his invention, never as an event.
  imagined: z.literal(true).optional().catch(undefined),
});
export type ContextNote = z.infer<typeof contextNoteSchema>;

export function groundedContextNotes(entries: unknown[], sources: string[]): ContextNote[] {
  const notes = entries.slice(0, 12).flatMap((entry) => {
    const parsed = contextNoteSchema.safeParse(entry);
    if (!parsed.success || !sources.some((source) => source.includes(parsed.data.evidence)))
      return [];
    const { time, imagined, ...note } = parsed.data;
    return [{ ...note, ...(time ? { time } : {}), ...(imagined ? { imagined } : {}) }];
  });
  // One episode is one note: a quote lying inside another note's quote is the same episode
  // told in pieces, so the fuller one is kept.
  return notes.filter(
    (note, index) =>
      !notes.some(
        (other, at) =>
          at !== index &&
          other.evidence.includes(note.evidence) &&
          (other.evidence.length > note.evidence.length || at < index),
      ),
  );
}
