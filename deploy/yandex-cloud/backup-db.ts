// bun deploy/yandex-cloud/backup-db.ts — one complete copy of the database into the private
// bucket, under backups/. Run daily by morfey-backup.timer; safe to run by hand at any time.
// Reads DATABASE_MIGRATION_URL and the MEDIA_* settings; prints no address and no secret.
import { spawn } from "node:child_process";
import { AwsClient } from "aws4fetch";

// Copies older than this are removed once a new one is safely stored.
const KEEP_DAYS = 30;
const PREFIX = "backups/";

const read = (name: string) => {
  const value = process.env[name];
  if (!value) {
    console.error(`Backup: ${name} is not set`);
    process.exit(1);
  }
  return value;
};

// The password travels in the environment of pg_dump, never on its command line.
function dump(url: URL): Promise<Uint8Array<ArrayBuffer>> {
  return new Promise((resolve, reject) => {
    const child = spawn("pg_dump", ["--format=custom", "--no-owner", "--no-privileges"], {
      env: {
        PATH: process.env["PATH"] ?? "/usr/bin:/bin",
        PGHOST: url.hostname,
        PGPORT: url.port || "5432",
        PGUSER: decodeURIComponent(url.username),
        PGPASSWORD: decodeURIComponent(url.password),
        PGDATABASE: url.pathname.slice(1),
        ...(url.searchParams.get("sslmode") ? { PGSSLMODE: url.searchParams.get("sslmode") ?? "" } : {}),
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    const parts: Buffer[] = [];
    let problem = "";
    child.stdout.on("data", (part: Buffer) => parts.push(part));
    child.stderr.on("data", (part: Buffer) => (problem += part.toString("utf8")));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) reject(new Error(`pg_dump exited with ${code}: ${problem.trim().slice(0, 300)}`));
      else resolve(new Uint8Array(Buffer.concat(parts)));
    });
  });
}

const endpoint = read("MEDIA_ENDPOINT").replace(/\/+$/, "");
const bucket = read("MEDIA_BUCKET");
const signer = new AwsClient({
  accessKeyId: read("MEDIA_ACCESS_KEY_ID"),
  secretAccessKey: read("MEDIA_SECRET_ACCESS_KEY"),
  region: process.env["MEDIA_REGION"] ?? "ru-central1",
  service: "s3",
  retries: 0,
});
const send = (path: string, init: RequestInit = {}) =>
  signer.fetch(`${endpoint}/${bucket}/${path}`, { ...init, signal: AbortSignal.timeout(120_000) });

try {
  const copy = await dump(new URL(read("DATABASE_MIGRATION_URL")));
  if (copy.byteLength < 1024) throw new Error("the copy is implausibly small");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const name = `${PREFIX}morfey-${stamp}Z.dump`;
  const stored = await send(name, {
    method: "PUT",
    body: copy,
    headers: { "Content-Type": "application/octet-stream" },
  });
  await stored.body?.cancel();
  if (!stored.ok) throw new Error(`the bucket refused the copy (${stored.status})`);
  const check = await send(name, { method: "HEAD" });
  if (!check.ok || Number(check.headers.get("content-length")) !== copy.byteLength)
    throw new Error("the stored copy does not match what was sent");

  // Only now are old copies removed: a failed night never thins the history.
  const listed = await signer.fetch(
    `${endpoint}/${bucket}?${new URLSearchParams({ "list-type": "2", prefix: PREFIX })}`,
    { signal: AbortSignal.timeout(120_000) },
  );
  if (!listed.ok) throw new Error(`the copy is stored, but old copies could not be listed (${listed.status})`);
  const listing = await listed.text();
  const limit = Date.now() - KEEP_DAYS * 86_400_000;
  let removed = 0;
  for (const match of listing.matchAll(/<Key>(backups\/morfey-(\d{4}-\d{2}-\d{2})T[^<]*\.dump)<\/Key>/g)) {
    const [, key, day] = match;
    if (!key || !day || Date.parse(`${day}T00:00:00Z`) >= limit) continue;
    const gone = await send(key, { method: "DELETE" });
    await gone.body?.cancel();
    if (gone.ok || gone.status === 404) removed++;
  }
  console.log(`Backup stored: ${name}, ${copy.byteLength} bytes; old copies removed: ${removed}`);
} catch (failure) {
  console.error("Backup failed:", failure instanceof Error ? failure.message : "unknown error");
  process.exit(1);
}
