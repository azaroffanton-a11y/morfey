// Recording pointers for the story sound library. Browser-only consumers: AudioDirector.
// New recordings are added as pointer files in src/assets/sounds, named
// sfx-<kind>-<nn>.asset.json or amb-<ambience>-<loop period in tenths of a second>.asset.json.
import chimeAsset from "@/assets/sphere-chime.asset.json";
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
import { STORY_AMBIENCES, STORY_SOUNDS, type StoryAmbience, type StorySound } from "./story-sounds";

const pointers = import.meta.glob<{ url: string }>("../assets/sounds/*.asset.json", {
  eager: true,
  import: "default",
});

const original: Partial<Record<StorySound, string>> = {
  chime: chimeAsset.url,
  click: clickAsset.url,
  wind: windAsset.url,
  water: waterAsset.url,
  steps: stepsAsset.url,
  door: doorAsset.url,
  pages: pagesAsset.url,
  purr: purrAsset.url,
  twig: twigAsset.url,
  clock: clockAsset.url,
  cloth: clothAsset.url,
  splash: splashAsset.url,
  rain: rainAsset.url,
  birds: birdsAsset.url,
  fire: fireAsset.url,
  wings: wingsAsset.url,
  bell: bellAsset.url,
  sparkle: sparkleAsset.url,
  owl: owlAsset.url,
  knock: knockAsset.url,
};

const sounds = Object.fromEntries(STORY_SOUNDS.map((kind) => [kind, [] as string[]])) as Record<
  StorySound,
  string[]
>;
const ambiences: Partial<Record<StoryAmbience, { url: string; period: number }>> = {};
for (const [kind, url] of Object.entries(original) as [StorySound, string][]) sounds[kind].push(url);
for (const path of Object.keys(pointers).sort()) {
  const url = pointers[path]?.url;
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
