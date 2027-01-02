// bun db/apply.ts — brings the database named by DATABASE_MIGRATION_URL up to date.
import { migrate } from "./migrate";

const url = process.env["DATABASE_MIGRATION_URL"];
if (!url) {
  console.error("Set DATABASE_MIGRATION_URL to the owner role's connection string");
  process.exit(1);
}
try {
  const applied = await migrate(url);
  console.log(applied.length ? `Applied: ${applied.join(", ")}` : "Database is up to date");
} catch (failure) {
  // The connection string holds a password: report the database's own message only.
  console.error("Migration failed:", failure instanceof Error ? failure.message : "unknown error");
  process.exit(1);
}
