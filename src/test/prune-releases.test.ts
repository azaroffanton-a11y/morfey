import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, rmSync, symlinkSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";

const temporary: string[] = [];
afterEach(() => { for (const path of temporary.splice(0)) rmSync(path, { recursive: true, force: true }); });
function fixture() {
  const base = mkdtempSync(join(tmpdir(), "morfey-prune-"));
  temporary.push(base);
  const root = join(base, "releases"), config = join(base, "config");
  mkdirSync(root); mkdirSync(config);
  const names = Array.from({ length: 9 }, (_, index) => `${"a".repeat(40)}-${100 + index}`);
  for (const name of names) mkdirSync(join(root, name));
  const release = (index: number) => join(root, names[index]!);
  const slot = (port: number, index: number) => writeFileSync(join(config, `${port}.env`), `RELEASE=${release(index)}\n`);
  const prune = () => execFileSync("bash", ["-c", 'source "$1"; prune_morfey_releases "$2" "$3" "$4"', "test", resolve("deploy/yandex-cloud/prune-releases.sh"), root, config, release(8)]);
  return { root, config, names, release, slot, prune };
}
describe("release retention", () => {
  it("keeps the newest five and removes only older unreferenced releases", () => {
    const f = fixture(); f.slot(3000, 7); f.slot(3001, 8); f.prune();
    expect(readdirSync(f.root).sort()).toEqual(f.names.slice(4).sort());
  });
  it("protects both service slots even when older than the newest five", () => {
    const f = fixture(); f.slot(3000, 0); f.slot(3001, 1); f.prune();
    expect(readdirSync(f.root).sort()).toEqual([f.names[0], f.names[1], ...f.names.slice(4)].sort());
  });
  it("does not delete anything when a service reference cannot be understood", () => {
    const f = fixture(); writeFileSync(join(f.config, "3000.env"), "RELEASE=/unexpected/path\n"); f.prune();
    expect(readdirSync(f.root).sort()).toEqual(f.names.sort());
  });
  it("leaves unrelated directories and symlink targets untouched", () => {
    const f = fixture(); mkdirSync(join(f.root, "manual-backup"));
    const outside = join(f.config, "outside"); mkdirSync(outside);
    symlinkSync(outside, join(f.root, `${"b".repeat(40)}-1`)); f.prune();
    expect(existsSync(join(f.root, "manual-backup"))).toBe(true);
    expect(existsSync(outside)).toBe(true);
    expect(readdirSync(f.root)).toContain(`${"b".repeat(40)}-1`);
  });
  it("can run repeatedly without removing protected rollback releases", () => {
    const f = fixture(); f.slot(3000, 0); f.slot(3001, 8); f.prune(); f.prune();
    expect(readdirSync(f.root).sort()).toEqual([f.names[0], ...f.names.slice(4)].sort());
  });
});