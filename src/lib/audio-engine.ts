// Browser audio production: narration (speech synthesis), mood music with ducking & fade-out, scene SFX.
import type { Story } from "./types";
import { ambienceGain, soundscapeGain } from "./story-soundscape";
import bedAsset from "@/assets/sphere-bed.asset.json";
import { localSound } from "./local-sound";
import { ambienceTrim, type StoryAmbience, type StorySound } from "./story-sounds";
import { AMBIENCE_ASSETS, SOUND_ASSETS } from "./sound-assets";
import { acquireAudio, type AudioLease } from "./shared-audio";
import { MUSIC_THEMES, MUSIC_CROSSFADE_SECONDS } from "./music-themes";

// New sound layers can be switched off here without touching stories or recordings.
export const SOUND_LAYERS = { ambience: true, room: true, sequences: true } as const;
const QUIET_KINDS = new Set<StorySound>([
  "chime",
  "bell",
  "sparkle",
  "magic",
  "gong",
  "ring",
  "gem",
]);
const SIDES: Partial<Record<StorySound, number>> = { wind: -0.2, water: 0.2 };
// A stable place for each kind of sound, never random: gentle width that survives mono.
export function soundPan(kind: StorySound) {
  const fixed = SIDES[kind];
  if (fixed !== undefined) return fixed;
  if (kind.startsWith("steps")) return 0;
  let sum = 0;
  for (const char of kind) sum += char.charCodeAt(0);
  return ((sum % 7) - 3) * 0.1;
}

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

export class AudioDirector {
  ctx: AudioContext | null = null;
  private audio: AudioLease | null = null;
  music: GainNode | null = null;
  private bed: AudioBufferSourceNode | null = null;
  private musicSources = new Set<AudioBufferSourceNode>();
  private bedGain: GainNode | null = null;
  private bedUrl = "";
  private moodRevision = 0;
  private filter: BiquadFilterNode | null = null;
  private speechNotch: BiquadFilterNode | null = null;
  private effects = new Set<AudioBufferSourceNode>();
  private events: number[] = [];
  private turns = new Map<StorySound, number>();
  private fx: { input: GainNode; nodes: AudioNode[] } | null = null;
  private surround: {
    kind: StoryAmbience;
    gain: GainNode;
    since: number;
    source?: AudioBufferSourceNode;
  } | null = null;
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
    void this.load(localSound(bedAsset)).catch(() => {});
  }
  // Fetch only what this story will play, never the whole library.
  prepare(kinds: Iterable<StorySound>, ambiences: Iterable<StoryAmbience> = []) {
    if (!this.ctx) return;
    for (const kind of kinds)
      for (const url of SOUND_ASSETS[kind] ?? []) void this.load(url).catch(() => {});
    for (const ambience of ambiences) {
      const asset = AMBIENCE_ASSETS[ambience];
      if (asset) void this.load(asset.url).catch(() => {});
    }
  }
  setMood(mood: Story["mood"]) {
    const changed = this.mood !== mood;
    this.mood = mood;
    if (this.ctx && this.filter)
      this.filter.frequency.setTargetAtTime(
        mood === "calm" ? 2400 : mood === "mystery" ? 3200 : 6500,
        this.ctx.currentTime,
        2,
      );
    if (this.music && (changed || !this.bed)) this.changeBed();
  }
  private changeBed() {
    const ctx = this.ctx;
    const master = this.music;
    const theme = MUSIC_THEMES[this.mood];
    if (!ctx || !master || theme.url === this.bedUrl) return;
    const revision = this.revision;
    const moodRevision = ++this.moodRevision;
    void this.load(theme.url)
      .then((buffer) => {
        if (
          this.ctx !== ctx ||
          revision !== this.revision ||
          moodRevision !== this.moodRevision ||
          ctx.state === "closed"
        )
          return;
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        const notch = ctx.createBiquadFilter();
        source.buffer = buffer;
        source.loop = true;
        source.loopStart = theme.period ? 0.025 : Math.min(8, buffer.duration / 8);
        source.loopEnd = theme.period
          ? Math.min(buffer.duration, source.loopStart + theme.period)
          : Math.max(source.loopStart + 1, buffer.duration - 12);
        filter.type = "lowpass";
        filter.frequency.value =
          this.mood === "calm" ? 2400 : this.mood === "mystery" ? 3200 : 6500;
        notch.type = "peaking";
        notch.frequency.value = 1800;
        notch.Q.value = 0.65;
        notch.gain.value = -6;
        gain.gain.value = this.bed ? 0 : 1;
        source.connect(filter).connect(notch).connect(gain).connect(master);
        const previous = this.bed;
        const previousGain = this.bedGain;
        if (previous && previousGain) {
          previousGain.gain.cancelScheduledValues(ctx.currentTime);
          previousGain.gain.setTargetAtTime(0, ctx.currentTime, MUSIC_CROSSFADE_SECONDS / 5);
          gain.gain.setTargetAtTime(1, ctx.currentTime, MUSIC_CROSSFADE_SECONDS / 5);
          previous.stop(ctx.currentTime + MUSIC_CROSSFADE_SECONDS);
        }
        this.musicSources.add(source);
        source.onended = () => {
          this.musicSources.delete(source);
          source.disconnect();
          filter.disconnect();
          notch.disconnect();
          gain.disconnect();
        };
        this.bed = source;
        this.bedGain = gain;
        this.bedUrl = theme.url;
        this.filter = filter;
        this.speechNotch = notch;
        source.start(ctx.currentTime, source.loopStart);
      })
      .catch(() => {
        /* Keep the previous music; never block narration. */
      });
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
    this.events = [];
    if (this.ctx && this.surround)
      this.surround.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
  }
  startMusic(mood: Story["mood"]) {
    this.setMood(mood);
    if (this.music) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    const master = ctx.createGain();
    master.gain.value = 0;
    if (!this.audio) return;
    master.connect(this.audio.ambience);
    this.music = master;
    this.changeBed();
  }
  // `breath` (0..1) opens music and surrounding in a real pause between phrases: a gentle
  // rise, and a quicker return under the voice before the next word.
  duck(on: boolean, fade = 1, breath: boolean | number = 0) {
    if (!this.ctx || !this.music) return;
    const now = this.ctx.currentTime;
    const open = Number(breath) > 0;
    const pace = !on ? 0.15 : open ? 0.12 : 0.07;
    this.music.gain.cancelScheduledValues(now);
    this.music.gain.setTargetAtTime(soundscapeGain(on, fade, breath), now, pace);
    this.speechNotch?.gain.setTargetAtTime(on && !open ? -6 : on ? -3 : 0, now, pace);
    const surround = this.surround;
    if (surround)
      surround.gain.gain.setTargetAtTime(
        ambienceGain(on, fade, breath) * ambienceTrim(surround.kind),
        now,
        // A new place arrives slowly; afterwards it breathes with the voice.
        now - surround.since < 2.5 ? 0.9 : open || !on ? 0.2 : 0.1,
      );
  }
  // One looping surrounding at a time; changing it crossfades, null fades it away.
  setAmbience(kind: StoryAmbience | null) {
    const ctx = this.ctx;
    if (this.surround?.kind === kind || (!kind && !this.surround)) return;
    const previous = this.surround;
    this.surround = null;
    if (previous && ctx) {
      previous.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.5);
      const { source, gain } = previous;
      setTimeout(() => {
        try {
          source?.stop();
        } catch {
          /* already ended */
        }
        source?.disconnect();
        gain.disconnect();
      }, 2500);
    }
    const asset = kind && SOUND_LAYERS.ambience ? AMBIENCE_ASSETS[kind] : undefined;
    if (!kind || !asset || !ctx || !this.audio) return;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.audio.ambience);
    const entry: NonNullable<AudioDirector["surround"]> = { kind, gain, since: ctx.currentTime };
    this.surround = entry;
    const revision = this.revision;
    void this.load(asset.url)
      .then((buffer) => {
        if (this.surround !== entry || this.revision !== revision || ctx.state === "closed") return;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        // Recordings repeat with this period and carry a wrap-around tail, so the loop
        // region is seamless whatever padding the codec added at either end.
        source.loopStart = 0.1;
        source.loopEnd = Math.min(buffer.duration, 0.1 + asset.period);
        source.connect(gain);
        entry.source = source;
        source.start(ctx.currentTime, 0.1);
      })
      .catch(() => {
        /* A missing surrounding leaves the scene with voice and music. */
      });
  }
  private effectBus() {
    const ctx = this.ctx;
    if (!ctx || !this.audio) return null;
    if (this.fx) return this.fx.input;
    const input = ctx.createGain();
    input.connect(this.audio.ambience);
    const nodes: AudioNode[] = [input];
    if (SOUND_LAYERS.room)
      try {
        // Short reflections place effects in the same soft room as the voice.
        const soften = ctx.createBiquadFilter();
        soften.type = "lowpass";
        soften.frequency.value = 3800;
        soften.connect(this.audio.ambience);
        nodes.push(soften);
        for (const [time, level] of [
          [0.031, 0.2],
          [0.057, 0.14],
          [0.093, 0.08],
        ] as const) {
          const delay = ctx.createDelay(0.2);
          delay.delayTime.value = time;
          const gain = ctx.createGain();
          gain.gain.value = level;
          input.connect(delay);
          delay.connect(gain);
          gain.connect(soften);
          nodes.push(delay, gain);
        }
      } catch {
        /* Dry effects are already connected. */
      }
    this.fx = { input, nodes };
    return input;
  }
  // `count` repeats an explicitly counted action (three knocks) as one sequence.
  // Returns why nothing played, for anonymous diagnostics; undefined when it did.
  sfx(kind: StorySound, count = 1): "locked" | "missing" | "loading" | "busy" | undefined {
    const ctx = this.ctx;
    const out = this.effectBus();
    if (!ctx || !out || ctx.state !== "running") return "locked";
    const urls = SOUND_ASSETS[kind] ?? [];
    if (!urls.length) return "missing";
    const ready = urls.flatMap((url) => {
      const buffer = this.buffers.get(url);
      return buffer ? [buffer] : [];
    });
    if (!ready.length) {
      for (const url of urls) void this.load(url).catch(() => {});
      return "loading";
    }
    const now = ctx.currentTime;
    this.events = this.events.filter((end) => end > now);
    // At most two short events over the voice at once.
    if (this.events.length >= 2) return "busy";
    const turn = this.turns.get(kind) ?? 0;
    this.turns.set(kind, turn + 1);
    const walking = kind.startsWith("steps");
    const first = ready[turn % ready.length];
    if (!first) return "missing";
    const repeats = SOUND_LAYERS.sequences && first.duration <= 1.2 ? Math.max(1, count) : 1;
    const level = QUIET_KINDS.has(kind) ? 0.16 : 0.22;
    let at = now + 0.02;
    for (let i = 0; i < repeats; i++) {
      // Steps alternate recordings like two feet; a knock repeats the same object.
      const buffer = (walking ? ready[(turn + i) % ready.length] : first) ?? first;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = 1 + ((i % 3) - 1) * 0.025;
      const gain = ctx.createGain();
      gain.gain.value = level * (i === 0 ? 1 : 0.86 + (i % 2) * 0.08);
      const pan = ctx.createStereoPanner();
      pan.pan.value = soundPan(kind);
      source.connect(gain).connect(pan).connect(out);
      this.effects.add(source);
      source.onended = () => {
        this.effects.delete(source);
        source.disconnect();
        gain.disconnect();
        pan.disconnect();
      };
      source.start(at);
      at += Math.min(0.5, Math.max(0.26, buffer.duration * 0.85));
    }
    this.events.push(at);
    return undefined;
  }
  stop() {
    this.revision++;
    this.quiet();
    this.musicSources.forEach((source) => {
      try {
        source.stop();
      } catch {
        /* already ended */
      }
      source.disconnect();
    });
    this.musicSources.clear();
    this.bed?.disconnect();
    try {
      this.surround?.source?.stop();
    } catch {
      /* already ended */
    }
    this.surround?.source?.disconnect();
    this.surround?.gain.disconnect();
    this.surround = null;
    this.fx?.nodes.forEach((node) => node.disconnect());
    this.fx = null;
    this.events = [];
    this.music?.disconnect();
    this.filter?.disconnect();
    this.speechNotch?.disconnect();
    this.audio?.release();
    this.audio = null;
    this.ctx = null;
    this.music = null;
    this.bed = null;
    this.bedGain = null;
    this.bedUrl = "";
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
