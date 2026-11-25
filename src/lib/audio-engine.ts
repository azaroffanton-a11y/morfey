// Browser audio production: narration (speech synthesis), mood music with ducking & fade-out, scene SFX.
import type { Story } from "./types";
import { soundscapeGain } from "./story-soundscape";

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

const MOOD_CHORDS: Record<Story["mood"], number[]> = {
  calm: [220, 277.18, 329.63],
  wonder: [261.63, 329.63, 392, 493.88],
  mystery: [220, 261.63, 311.13],
  funny: [293.66, 369.99, 440],
  adventure: [196, 246.94, 293.66, 392],
};

export class AudioDirector {
  ctx: AudioContext | null = null;
  music: GainNode | null = null;
  oscs: OscillatorNode[] = [];
  private tones: OscillatorNode[] = [];
  private effects = new Set<AudioScheduledSourceNode>();

  // Called in the touch gesture, before asynchronous preparation (important on phones).
  unlock() {
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
  }

  setMood(mood: Story["mood"]) {
    const ctx = this.ctx;
    if (!ctx) return;
    const chord = MOOD_CHORDS[mood];
    this.tones.forEach((tone, index) => {
      const note = chord[index % chord.length];
      if (note) tone.frequency.setTargetAtTime(note / 2, ctx.currentTime, 2.5);
    });
  }

  quiet() {
    const ctx = this.ctx;
    if (ctx && this.music) {
      this.music.gain.cancelScheduledValues(ctx.currentTime);
      this.music.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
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
    if (this.music) {
      this.setMood(mood);
      return;
    }
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    const master = ctx.createGain();
    master.gain.value = 0;
    master.gain.linearRampToValueAtTime(soundscapeGain(false), ctx.currentTime + 3);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    filter.connect(master).connect(ctx.destination);
    this.music = master;
    const chord = MOOD_CHORDS[mood];
    [0, 1, 2, 3].forEach((i) => {
      const f = chord[i % chord.length];
      if (!f) return;
      const o = ctx.createOscillator();
      o.type = i % 2 ? "triangle" : "sine";
      o.frequency.value = f / 2;
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = 0.07 + i * 0.03;
      lg.gain.value = 2;
      lfo.connect(lg).connect(o.detune);
      const g = ctx.createGain();
      g.gain.value = 0.25;
      o.connect(g).connect(filter);
      o.start();
      lfo.start();
      this.oscs.push(o, lfo);
      this.tones.push(o);
    });
  }
  duck(on: boolean, fade = 1) {
    if (!this.ctx || !this.music) return;
    const target = soundscapeGain(on, fade);
    this.music.gain.cancelScheduledValues(this.ctx.currentTime);
    this.music.gain.setTargetAtTime(target, this.ctx.currentTime, on ? 0.12 : 0.8);
  }
  sfx(kind: string) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    const pan = ctx.createStereoPanner();
    pan.pan.value = kind === "wind" ? -0.25 : kind === "water" ? 0.2 : 0;
    g.connect(pan).connect(ctx.destination);
    if (kind === "wind" || kind === "water") {
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2.5, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = kind === "wind" ? 380 : 700;
      f.Q.value = 0.6;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.025, t + 0.8);
      g.gain.linearRampToValueAtTime(0, t + 2.5);
      src.connect(f).connect(g);
      src.start(t);
      src.stop(t + 2.5);
      this.effects.add(src);
      src.onended = () => {
        this.effects.delete(src);
        src.disconnect();
        f.disconnect();
        g.disconnect();
        pan.disconnect();
      };
      return;
    }
    if (kind === "click") {
      const click = ctx.createOscillator();
      click.type = "triangle";
      click.frequency.setValueAtTime(750, t);
      click.frequency.exponentialRampToValueAtTime(250, t + 0.08);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.025, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      click.connect(g);
      this.effects.add(click);
      click.onended = () => {
        this.effects.delete(click);
        click.disconnect();
        g.disconnect();
        pan.disconnect();
      };
      click.start(t);
      click.stop(t + 0.12);
      return;
    }
    const notes =
      kind === "laugh"
        ? [523, 659, 523, 784]
        : kind === "steps"
          ? [110, 110, 110]
          : [880, 1175, 1568];
    notes.forEach((n, i) => {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = kind === "steps" ? "triangle" : "sine";
      o.frequency.value = n;
      const st = t + i * (kind === "steps" ? 0.35 : 0.14);
      og.gain.setValueAtTime(0, st);
      og.gain.linearRampToValueAtTime(kind === "steps" ? 0.014 : 0.022, st + 0.02);
      og.gain.exponentialRampToValueAtTime(0.0001, st + (kind === "steps" ? 0.12 : 0.9));
      o.connect(og).connect(g);
      o.start(st);
      o.stop(st + 1);
      this.effects.add(o);
      o.onended = () => {
        this.effects.delete(o);
        o.disconnect();
        og.disconnect();
        if (i === notes.length - 1) {
          g.disconnect();
          pan.disconnect();
        }
      };
    });
    g.gain.value = 1;
  }
  stop() {
    this.quiet();
    this.oscs.forEach((o) => {
      try {
        o.stop();
      } catch {
        /* */
      }
    });
    this.oscs = [];
    this.tones = [];
    if (this.ctx && this.ctx.state !== "closed") void this.ctx.close().catch(() => {});
    this.ctx = null;
    this.music = null;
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
