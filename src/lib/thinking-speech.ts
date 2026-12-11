import { normalizeSpeechBuffer } from "./speech-playback";
import { acquireAudio, audioIsCurrent, type AudioLease } from "./shared-audio";

// One waiting recording; `road` marks a stretch of the road scene rather than a reminder.
export type WaitingLine = { bytes: ArrayBuffer; road: boolean };
// Returns the recording of one waiting line, or null when there are no more.
export type WaitingLineLoader = (index: number) => Promise<WaitingLine | null>;
// The first line follows the transition at once. The road is one scene: its stretches
// follow each other after a breath, the next one fetched while the current sounds, so
// the telling runs unbroken up to the first written scene however long the writing takes.
// Plain reminders (no shared scene) stay sparse, each bought only when its turn comes.
export const WAITING_FIRST_DELAY = 1_200;
export const ROAD_GAP = 2_800;
export const WAITING_GAP = 8_000;
export const WAITING_MAX_LINES = 8;

// Speaks this request's own reminders one at a time while the story is written.
// Each line is requested once; a failed line is skipped, never asked for again.
export class ThinkingSpeechPlayer {
  readonly level = { current: 0 };
  private ctx: AudioContext | null = null;
  private audio: AudioLease | null = null;
  private meter: AnalyserNode | null = null;
  private recordings = new Map<number, Promise<{ buffer: AudioBuffer; road: boolean } | null>>();
  private source: AudioBufferSourceNode | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private revision = 0;
  private draining: (() => void) | null = null;
  private active = false;
  private exhausted = false;
  private frame = 0;
  unlock() {
    if (typeof AudioContext === "undefined") return;
    try {
      if (this.audio && !audioIsCurrent(this.audio)) {
        // The sound was rebuilt after an interruption: recordings decode again there.
        this.meter?.disconnect();
        this.audio.release();
        this.audio = null;
        this.meter = null;
        this.recordings.clear();
      }
      this.audio ??= acquireAudio();
      this.ctx = this.audio.context;
      if (!this.meter) {
        this.meter = this.ctx.createAnalyser();
        this.meter.fftSize = 256;
        this.meter.connect(this.audio.speech);
      }
      void this.ctx.resume().catch(() => {});
    } catch {
      /* Waiting speech is optional; it must not prevent a story. */
    }
  }
  private load(index: number, loader: WaitingLineLoader) {
    const existing = this.recordings.get(index);
    if (existing) return existing;
    const ctx = this.ctx;
    const pending = ctx
      ? loader(index)
          .then(async (line) => {
            if (!line) {
              this.exhausted = true; // No further lines: stop asking.
              return null;
            }
            const buffer = await ctx.decodeAudioData(line.bytes);
            normalizeSpeechBuffer(buffer);
            return { buffer, road: line.road };
          })
          .catch(() => null)
      : Promise.resolve(null);
    this.recordings.set(index, pending);
    return pending;
  }
  start(loader: WaitingLineLoader) {
    this.stop();
    this.recordings.clear();
    this.exhausted = false;
    this.active = true;
    const version = this.revision;
    let next = 0;
    let gap = WAITING_GAP;
    const live = () => this.active && this.revision === version;
    const schedule = (delay: number) => {
      if (!live() || this.exhausted || next >= WAITING_MAX_LINES) return;
      // Do not purchase optional speech before the delay has actually elapsed.
      this.timer = setTimeout(() => void speak(), delay);
    };
    const speak = async () => {
      const line = await this.load(next++, loader);
      const ctx = this.ctx;
      if (!live()) return;
      if (!line || !ctx || !this.meter) {
        schedule(gap); // A failed line is skipped, not the rest of the bridge.
        return;
      }
      gap = line.road ? ROAD_GAP : WAITING_GAP;
      try {
        await ctx.resume();
        if (!live() || ctx.state !== "running") return;
        const source = ctx.createBufferSource();
        source.buffer = line.buffer;
        source.connect(this.meter);
        this.source = source;
        source.onended = () => {
          source.disconnect();
          if (this.source !== source) return;
          this.source = null;
          this.level.current = 0;
          this.draining?.();
          this.draining = null;
          schedule(gap);
        };
        source.start();
        // The road must not stall on synthesis: have its next stretch ready in time.
        if (line.road && next < WAITING_MAX_LINES && !this.exhausted) void this.load(next, loader);
      } catch {
        this.source?.disconnect();
        this.source = null;
        schedule(gap);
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
    schedule(WAITING_FIRST_DELAY);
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
