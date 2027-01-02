// bun deploy/yandex-cloud/check-db.ts — before a release is started: the application's own
// role connects and may call the sign-in routines. Reads nothing and changes nothing.
import postgres from "postgres";

const url = process.env["DATABASE_URL"];
if (!url) {
  console.error("Set DATABASE_URL to the application role's connection string");
  process.exit(1);
}
const sql = postgres(url, { max: 1, connect_timeout: 5, onnotice: () => {} });
try {
  await sql`SELECT auth.session_account('deployment-check')`;
  console.log("Database: the application role connects and the sign-in routines answer.");
} catch (failure) {
  // The connection string holds a password: report the database's own message only.
  console.error("Database check failed:", failure instanceof Error ? failure.message : "unknown error");
  process.exit(1);
} finally {
  await sql.end();
}
