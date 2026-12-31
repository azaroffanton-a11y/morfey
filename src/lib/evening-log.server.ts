// One line per step of an evening, found in the server journal by the word "Evening".
// Fields are durations, sizes, counts and outcome names only: never spoken or written
// text, file paths or account ids.
type Field = string | number | boolean | undefined;

export function eveningLog(step: string, fields: Record<string, Field> = {}) {
  console.info("Evening", JSON.stringify({ step, ...fields }));
}

// Enough of an id to tell two evenings apart in the journal.
export const shortId = (id: string) => id.slice(0, 8);
