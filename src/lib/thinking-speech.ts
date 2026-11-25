import { normalizeSpeechBuffer } from "./speech-playback";
import { acquireAudio, type AudioLease } from "./shared-audio";
import cue0 from "@/assets/sphere-thinking-0.asset.json";
import cue1 from "@/assets/sphere-thinking-1.asset.json";
import cue2 from "@/assets/sphere-thinking-2.asset.json";
import cue3 from "@/assets/sphere-thinking-3.asset.json";
import cue4 from "@/assets/sphere-thinking-4.asset.json";
import cue5 from "@/assets/sphere-thinking-5.asset.json";

const urls = [cue0.url, cue1.url, cue2.url, cue3.url, cue4.url, cue5.url];
export function thinkingCueOrder(seed: string) {
  const hash = [...seed].reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 0);
  return Array.from({ length: urls.length }, (_, index) => (hash + index) % urls.length);
}

// Pre-recorded non-personal speech: no invented upcoming events, no paid wait loop.
export class ThinkingSpeechPlayer {
  readonly level = { current: 0 };
  private ctx: AudioContext | null = null;
  private audio: AudioLease | null = null;
  private meter: AnalyserNode | null = null;
  private recordings = new Map<number, Promise<AudioBuffer>>();
  private source: AudioBufferSourceNode | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private revision = 0;
  private draining: (() => void) | null = null;
  private active = false;
  private frame = 0;
  unlock() {
    if (typeof AudioContext === "undefined") return;
    try {
      this.audio ??= acquireAudio();
      this.ctx = this.audio.context;
      if (!this.meter) {
        this.meter = this.ctx.createAnalyser();
        this.meter.fftSize = 256;
        this.meter.connect(this.audio.speech);
      }
      void this.ctx.resume().catch(() => {});
      urls.forEach((_, index) => void this.load(index).catch(() => {}));
    } catch {
      /* Waiting speech is optional; it must not prevent a story. */
    }
  }
  private load(index: number) {
    const existing = this.recordings.get(index);
    if (existing) return existing;
    const ctx = this.ctx;
    const url = urls[index];
    if (!ctx || !url) return Promise.reject(new Error("Thinking audio unavailable"));
    const pending = fetch(url).then(async (response) => {
      if (!response.ok) throw new Error("Thinking audio unavailable");
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      normalizeSpeechBuffer(buffer);
      return buffer;
    });
    this.recordings.set(index, pending);
    return pending;
  }
  start(seed: string) {
    this.stop();
    this.active = true;
    const version = this.revision;
    const order = thinkingCueOrder(seed);
    let next = 0;
    const schedule = () => {
      if (!this.active || this.revision !== version || next >= order.length) return;
      this.timer = setTimeout(() => void speak(), 8000);
    };
    const speak = async () => {
      const index = order[next++];
      if (index === undefined) return;
      try {
        const buffer = await this.load(index);
        const ctx = this.ctx;
        if (!this.active || version !== this.revision || !ctx || !this.meter) return;
        await ctx.resume();
        if (!this.active || version !== this.revision || ctx.state !== "running") return;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(this.meter);
        this.source = source;
        source.onended = () => {
          source.disconnect();
          if (this.source !== source) return;
          this.source = null;
          this.level.current = 0;
          this.draining?.();
          this.draining = null;
          schedule();
        };
        source.start();
      } catch {
        schedule();
      }
    };
    const samples = new Uint8Array(256);
    const measure = () => {
      if (!this.active && !this.source) return;
      if (this.source) {
        this.meter?.getByteTimeDomainData(samples);
        this.level.current = Math.min(
          1,
          Math.sqrt(
            samples.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / samples.length,
          ) * 5,
        );
      }
      this.frame = requestAnimationFrame(measure);
    };
    this.frame = requestAnimationFrame(measure);
    schedule();
  }
  // Let only the currently spoken sentence finish before the first story word.
  finish(): Promise<void> {
    this.active = false;
    clearTimeout(this.timer);
    if (!this.source) return Promise.resolve();
    return new Promise<void>((resolve) => {
      this.draining = resolve;
    });
  }
  stop() {
    this.active = false;
    this.revision++;
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
    if (this.source) {
      this.source.onended = null;
      try {
        this.source.stop();
      } catch {
        /* Already ended. */
      }
      this.source.disconnect();
      this.source = null;
    }
    this.draining?.();
    this.draining = null;
    this.level.current = 0;
  }
  close() {
    this.stop();
    this.meter?.disconnect();
    this.audio?.release();
    this.audio = null;
    this.ctx = null;
    this.meter = null;
    this.recordings.clear();
  }
}
