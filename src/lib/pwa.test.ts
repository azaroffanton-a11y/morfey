import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const manifest = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));

describe("home-screen installation", () => {
  it("installs under the requested application identity", () => {
    expect(manifest.name).toBe("Сфера");
    expect(manifest.short_name).toBe("Сфера");
    expect(manifest.id).toBe("/");
    expect(manifest.start_url).toBe("/");
  });

  it("opens without browser chrome with fullscreen where supported", () => {
    expect(manifest.display).toBe("standalone");
    expect(manifest.display_override).toEqual(["fullscreen", "standalone"]);
    expect(manifest.scope).toBe("/");
  });

  it("ships valid square icons including a maskable app icon", () => {
    for (const icon of manifest.icons) {
      const bytes = readFileSync(`public${icon.src}`);
      const width = bytes.readUInt32BE(16);
      const height = bytes.readUInt32BE(20);
      expect(`${width}x${height}`).toBe(icon.sizes);
    }
    expect(manifest.icons.some((icon: { purpose: string }) => icon.purpose === "maskable")).toBe(
      true,
    );
  });
});
