// Recording pointers for the story sound library. Browser-only consumers: AudioDirector.
// New recordings are added as pointer files in src/assets/sounds, named
// sfx-<kind>-<nn>.asset.json or amb-<ambience>-<loop period in tenths of a second>.asset.json.
import clickAsset from "@/assets/sphere-click.asset.json";
import windAsset from "@/assets/sphere-wind.asset.json";
import waterAsset from "@/assets/sphere-water.asset.json";
import stepsAsset from "@/assets/sphere-steps.asset.json";
import doorAsset from "@/assets/sphere-door.asset.json";
import pagesAsset from "@/assets/sphere-pages.asset.json";
import purrAsset from "@/assets/sphere-purr.asset.json";
import twigAsset from "@/assets/sphere-twig.asset.json";
import clockAsset from "@/assets/sphere-clock.asset.json";
import clothAsset from "@/assets/sphere-cloth.asset.json";
import splashAsset from "@/assets/sphere-splash.asset.json";
import rainAsset from "@/assets/sphere-rain.asset.json";
import birdsAsset from "@/assets/sphere-birds.asset.json";
import fireAsset from "@/assets/sphere-fire.asset.json";
import wingsAsset from "@/assets/sphere-wings.asset.json";
import bellAsset from "@/assets/sphere-bell.asset.json";
import sparkleAsset from "@/assets/sphere-sparkle.asset.json";
import owlAsset from "@/assets/sphere-owl.asset.json";
import knockAsset from "@/assets/sphere-knock.asset.json";
import { localSound } from "./local-sound";
import { STORY_AMBIENCES, STORY_SOUNDS, type StoryAmbience, type StorySound } from "./story-sounds";

// Only the file name is taken from each pointer, so the rest of it stays out of the bundle.
const pointers = import.meta.glob<string>("../assets/sounds/*.asset.json", {
  eager: true,
  import: "original_filename",
});

const original: Partial<Record<StorySound, string>> = {
  // A ringing event needs a bell recording, not an excerpt of the music bed.
  chime: localSound({ original_filename: "sfx-bell-02.mp3" }),
  click: localSound(clickAsset),
  wind: localSound(windAsset),
  water: localSound(waterAsset),
  steps: localSound(stepsAsset),
  door: localSound(doorAsset),
  pages: localSound(pagesAsset),
  purr: localSound(purrAsset),
  twig: localSound(twigAsset),
  clock: localSound(clockAsset),
  cloth: localSound(clothAsset),
  splash: localSound(splashAsset),
  rain: localSound(rainAsset),
  birds: localSound(birdsAsset),
  fire: localSound(fireAsset),
  wings: localSound(wingsAsset),
  bell: localSound(bellAsset),
  sparkle: localSound(sparkleAsset),
  owl: localSound(owlAsset),
  knock: localSound(knockAsset),
};

const sounds = Object.fromEntries(STORY_SOUNDS.map((kind) => [kind, [] as string[]])) as Record<
  StorySound,
  string[]
>;
const ambiences: Partial<Record<StoryAmbience, { url: string; period: number }>> = {};
for (const [kind, url] of Object.entries(original) as [StorySound, string][]) sounds[kind].push(url);
for (const path of Object.keys(pointers).sort()) {
  const file = pointers[path];
  const url = file ? localSound({ original_filename: file }) : "";
  const name = /\/(sfx|amb)-([a-z_]+)-(\d+)\.asset\.json$/u.exec(path);
  if (!url || !name) continue;
  const key = name[2] ?? "";
  if (name[1] === "sfx" && (STORY_SOUNDS as readonly string[]).includes(key))
    sounds[key as StorySound].push(url);
  if (name[1] === "amb" && (STORY_AMBIENCES as readonly string[]).includes(key))
    ambiences[key as StoryAmbience] = { url, period: Number(name[3]) / 10 };
}

export const SOUND_ASSETS: Readonly<Record<StorySound, readonly string[]>> = sounds;
export const AMBIENCE_ASSETS: Readonly<
  Partial<Record<StoryAmbience, { url: string; period: number }>>
> = ambiences;
