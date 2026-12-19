#!/usr/bin/env node
// Keeps public/sounds in step with the audio pointer files under src/assets.
// The pointers stay the catalogue and provenance record; the app plays the local copy,
// so a self-hosted release needs no Lovable asset route at runtime.
//   bun scripts/sync-sounds.mjs          download recordings that are missing or incomplete
//   bun scripts/sync-sounds.mjs --check  only verify; exit 1 when a recording is absent
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

const root = new URL("../", import.meta.url).pathname;
const target = join(root, "public/sounds");
const origin = process.env.SOUND_ORIGIN ?? "https://morfey.lovable.app";
const checkOnly = process.argv.includes("--check");

async function pointers(dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await pointers(path)));
    else if (entry.name.endsWith(".asset.json")) found.push(JSON.parse(await readFile(path, "utf8")));
  }
  return found;
}

const audio = (await pointers(join(root, "src/assets"))).filter((pointer) =>
  String(pointer.content_type).startsWith("audio/"),
);
const names = new Set(audio.map((pointer) => pointer.original_filename));
if (names.size !== audio.length) throw new Error("Two recordings share one file name");
await mkdir(target, { recursive: true });
const size = (path) => stat(path).then((info) => info.size, () => -1);
const missing = [];
for (const pointer of audio)
  if ((await size(join(target, pointer.original_filename))) !== pointer.size) missing.push(pointer);
const extra = (await readdir(target)).filter((name) => !names.has(name));
if (checkOnly) {
  if (missing.length || extra.length) {
    console.error(`Sound library mismatch: ${missing.length} missing, ${extra.length} unlisted`);
    for (const pointer of missing.slice(0, 10)) console.error(`  missing ${pointer.original_filename}`);
    for (const name of extra.slice(0, 10)) console.error(`  unlisted ${name}`);
    process.exit(1);
  }
  console.log(`Sound library complete: ${audio.length} recordings`);
  process.exit(0);
}
let failed = 0;
const queue = [...missing];
await Promise.all(
  Array.from({ length: 8 }, async () => {
    for (let pointer = queue.shift(); pointer; pointer = queue.shift()) {
      try {
        const response = await fetch(origin + pointer.url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const bytes = Buffer.from(await response.arrayBuffer());
        if (bytes.length !== pointer.size) throw new Error(`size ${bytes.length}, expected ${pointer.size}`);
        await writeFile(join(target, pointer.original_filename), bytes);
      } catch (problem) {
        failed++;
        console.error(`${pointer.original_filename}: ${problem.message}`);
      }
    }
  }),
);
console.log(`Downloaded ${missing.length - failed} of ${missing.length}; ${audio.length} recordings listed`);
if (failed) process.exit(1);
