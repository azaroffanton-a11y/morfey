import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import postgres from "postgres";

const folder = join(import.meta.dirname, "migrations");

// Applies db/migrations in name order, each file once and whole: a file that fails leaves
// nothing behind. Connects as the owner role; the application's own role cannot run this.
export async function migrate(url: string): Promise<string[]> {
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await sql`CREATE TABLE IF NOT EXISTS public.schema_migrations (
      name text PRIMARY KEY, applied_at timestamp with time zone NOT NULL DEFAULT now())`;
    const files = (await readdir(folder)).filter((name) => name.endsWith(".sql")).sort();
    const applied: string[] = [];
    for (const name of files) {
      const text = await readFile(join(folder, name), "utf8");
      const done = await sql.begin(async (tx) => {
        // Two deployments at once: the second waits here and then finds the file applied.
        await tx`SELECT pg_advisory_xact_lock(hashtextextended('morfey:migrate', 0))`;
        const known = await tx`SELECT 1 FROM public.schema_migrations WHERE name = ${name}`;
        if (known.length) return false;
        await tx.unsafe(text);
        await tx`INSERT INTO public.schema_migrations (name) VALUES (${name})`;
        return true;
      });
      if (done) applied.push(name);
    }
    return applied;
  } finally {
    await sql.end();
  }
}
