import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, statSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

function configure(input: string, check: (result: ReturnType<typeof spawnSync>, env: string, mode: number) => void) {
  const dir = mkdtempSync(join(tmpdir(), "morfey-key-test-"));
  try {
    const settings = join(dir, "settings"); mkdirSync(settings);
    const env = join(settings, "app.env");
    writeFileSync(env, "YANDEX_FOLDER_ID=unchanged\nPROXYAPI_KEY=old-test-value\nAI_PROVIDER=lovable\n", { mode: 0o600 });
    const source = readFileSync("deploy/yandex-cloud/configure-proxyapi.sh", "utf8");
    const script = join(dir, "configure.sh");
    // Run only against temporary fake credentials, never the VM settings.
    writeFileSync(script, source.replaceAll("/etc/morfey", settings));
    const result = spawnSync("bash", [script], { input, encoding: "utf8" });
    check(result, readFileSync(env, "utf8"), statSync(env).mode & 0o777);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

describe("protected VM provider setup", () => {
  it("atomically replaces provider settings, preserves other settings and never prints the input", () => {
    configure("fake-unit-test-value\n", (result, env, mode) => {
      expect(result.status).toBe(0);
      expect(env).toContain("YANDEX_FOLDER_ID=unchanged");
      expect(env).toContain("AI_PROVIDER=proxyapi");
      expect(env).toContain("PROXYAPI_KEY=fake-unit-test-value");
      expect(env).not.toContain("old-test-value");
      expect(env.match(/PROXYAPI_KEY=/g)).toHaveLength(1);
      expect(mode).toBe(0o600);
      expect(String(result.stdout) + String(result.stderr)).not.toContain("fake-unit-test-value");
    });
  });
  it.each(["\n", "invalid value\n", "$(invalid)\n"])("rejects unsafe input without changing existing settings", (input) => {
    configure(input, (result, env, mode) => {
      expect(result.status).not.toBe(0);
      expect(env).toBe("YANDEX_FOLDER_ID=unchanged\nPROXYAPI_KEY=old-test-value\nAI_PROVIDER=lovable\n");
      expect(mode).toBe(0o600);
    });
  });
});
