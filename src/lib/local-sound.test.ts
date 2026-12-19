import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { localSound } from "./local-sound";
import { MUSIC_THEMES } from "./music-themes";
import { AMBIENCE_ASSETS, SOUND_ASSETS } from "./sound-assets";

type Pointer = { original_filename: string; size: number; content_type: string };
function pointers(dir: string): Pointer[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return pointers(path);
    return entry.name.endsWith(".asset.json")
      ? [JSON.parse(readFileSync(path, "utf8")) as Pointer]
      : [];
  });
}
const sizeOf = (url: string) => statSync(join("public", url)).size;

describe("the sound library served by the site itself", () => {
  const audio = pointers("src/assets").filter((pointer) => pointer.content_type.startsWith("audio/"));
  it("holds every listed recording, complete, under its own name", () => {
    expect(audio.length).toBeGreaterThan(300);
    for (const pointer of audio) expect(sizeOf(localSound(pointer)), pointer.original_filename).toBe(pointer.size);
    expect(readdirSync("public/sounds").length).toBe(audio.length);
  });
  it("plays music, effects and surroundings from local files only", () => {
    const urls = [
      ...Object.values(MUSIC_THEMES).map((theme) => theme.url),
      ...Object.values(SOUND_ASSETS).flat(),
      ...Object.values(AMBIENCE_ASSETS).map((entry) => entry.url),
    ];
    expect(urls.length).toBeGreaterThan(300);
    for (const url of urls) {
      expect(url).toMatch(/^\/sounds\/[\w.-]+$/u);
      expect(sizeOf(url)).toBeGreaterThan(0);
    }
  });
});
