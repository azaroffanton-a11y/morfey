// Browser audio production: narration (speech synthesis), mood music with ducking & fade-out, scene SFX.
import type { Story } from "./types";
import { soundscapeGain } from "./story-soundscape";
import bedAsset from "@/assets/sphere-bed.asset.json";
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
import type { StorySound } from "./story-sounds";
import { acquireAudio, type AudioLease } from "./shared-audio";

export const WORDS_PER_SEC = 2.3;

export type Segment = { scene: number; text: string; start: number; dur: number };

export function buildTimeline(story: Story): { segments: Segment[]; total: number } {
  const segments: Segment[] = [];
  let t = 0;
  story.scenes.forEach((sc, i) => {
    const parts = `${sc.title}. ${sc.text}`.match(/[^.!?…]+[.!?…]+[»"]?|\S[^.!?…]*$/g) ?? [sc.text];
    for (const p of parts) {
      const words = p.trim().split(/\s+/).length;
      const dur = Math.max(1.2, words / WORDS_PER_SEC + 0.4);
      segments.push({ scene: i, text: p.trim(), start: t, dur });
      t += dur;
    }
    t += 1.5; // pause between scenes
  });
  return { segments, total: t };
}

const SOUND_ASSETS: Record<StorySound, string> = {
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

export class AudioDirector {
  ctx: AudioContext | null = null;
  private audio: AudioLease | null = null;
  music: GainNode | null = null;
  private bed: AudioBufferSourceNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private speechNotch: BiquadFilterNode | null = null;
  private effects = new Set<AudioBufferSourceNode>();
  private buffers = new Map<string, AudioBuffer>();
  private loading = new Map<string, Promise<AudioBuffer>>();
  private revision = 0;
  private mood: Story["mood"] = "wonder";
  private load(url: string) {
    const existing = this.loading.get(url);
    if (existing) return existing;
    const ctx = this.ctx;
    if (!ctx) return Promise.reject(new Error("Sound not unlocked"));
    const pending = fetch(url).then(async (response) => {
      if (!response.ok) throw new Error("Sound asset unavailable");
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      this.buffers.set(url, buffer);
      return buffer;
    });
    this.loading.set(url, pending);
    return pending;
  }
  // Called in the user's touch gesture, before async voice work.
  unlock() {
    this.audio ??= acquireAudio();
    this.ctx = this.audio.context;
    if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
    for (const url of [bedAsset.url, ...Object.values(SOUND_ASSETS)])
      void this.load(url).catch(() => {});
  }
  setMood(mood: Story["mood"]) {
    this.mood = mood;
    if (this.ctx && this.filter)
      this.filter.frequency.setTargetAtTime(
        mood === "calm" ? 2400 : mood === "mystery" ? 3200 : 6500,
        this.ctx.currentTime,
        2,
      );
  }
  quiet() {
    if (this.ctx && this.music) {
      this.music.gain.cancelScheduledValues(this.ctx.currentTime);
      this.music.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
    this.effects.forEach((source) => {
      try {
        source.stop();
      } catch {
        /* already ended */
      }
    });
    this.effects.clear();
  }
  startMusic(mood: Story["mood"]) {
    this.setMood(mood);
    if (this.music) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    const revision = this.revision;
    const master = ctx.createGain();
    master.gain.value = 0;
    if (!this.audio) return;
    master.connect(this.audio.ambience);
    this.music = master;
    void this.load(bedAsset.url)
      .then((buffer) => {
        if (this.ctx !== ctx || this.revision !== revision || ctx.state === "closed") return;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        // Loop the steady middle, not the track's introduction or closing silence.
        source.loopStart = Math.min(8, buffer.duration / 8);
        source.loopEnd = Math.max(source.loopStart + 1, buffer.duration - 12);
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        const notch = ctx.createBiquadFilter();
        notch.type = "peaking";
        notch.frequency.value = 1800;
        notch.Q.value = 0.65;
        notch.gain.value = -6;
        source.connect(filter).connect(notch).connect(master);
        this.speechNotch = notch;
        this.filter = filter;
        this.bed = source;
        this.setMood(this.mood);
        source.start(ctx.currentTime, source.loopStart);
      })
      .catch(() => {
        /* Optional ambience must never prevent speech. */
      });
  }
  duck(on: boolean, fade = 1) {
    if (!this.ctx || !this.music) return;
    this.music.gain.cancelScheduledValues(this.ctx.currentTime);
    this.music.gain.setTargetAtTime(
      soundscapeGain(on, fade),
      this.ctx.currentTime,
      on ? 0.08 : 0.15,
    );
    this.speechNotch?.gain.setTargetAtTime(on ? -6 : 0, this.ctx.currentTime, on ? 0.08 : 0.15);
  }
  sfx(kind: StorySound) {
    const ctx = this.ctx;
    const url = SOUND_ASSETS[kind];
    const buffer = url ? this.buffers.get(url) : null;
    if (!ctx || !buffer || ctx.state !== "running") return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = kind === "chime" || kind === "bell" || kind === "sparkle" ? 0.16 : 0.22;
    const pan = ctx.createStereoPanner();
    pan.pan.value = kind === "wind" ? -0.2 : kind === "water" ? 0.2 : 0;
    if (!this.audio) return;
    source.connect(gain).connect(pan).connect(this.audio.ambience);
    this.effects.add(source);
    source.onended = () => {
      this.effects.delete(source);
      source.disconnect();
      gain.disconnect();
      pan.disconnect();
    };
    source.start();
  }
  stop() {
    this.revision++;
    this.quiet();
    try {
      this.bed?.stop();
    } catch {
      /* already ended */
    }
    this.bed?.disconnect();
    this.music?.disconnect();
    this.filter?.disconnect();
    this.speechNotch?.disconnect();
    this.audio?.release();
    this.audio = null;
    this.ctx = null;
    this.music = null;
    this.bed = null;
    this.filter = null;
    this.speechNotch = null;
    this.buffers.clear();
    this.loading.clear();
  }
}

export function speak(
  text: string,
  opts: { pitch?: number; rate?: number; onEnd?: () => void } = {},
) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    opts.onEnd?.();
    return;
  }
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ru-RU";
  const v = speechSynthesis.getVoices().find((x) => x.lang.startsWith("ru"));
  if (v) u.voice = v;
  u.pitch = opts.pitch ?? 1;
  u.rate = opts.rate ?? 0.92;
  u.onend = () => opts.onEnd?.();
  u.onerror = () => opts.onEnd?.();
  speechSynthesis.speak(u);
}
