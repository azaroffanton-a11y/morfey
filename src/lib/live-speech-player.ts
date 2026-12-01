// Decoded speech uses the common speech bus, never createMediaElementSource. Dialogue
// replies arrive as raw audio from the live voice, the story bridge as a recording.
import { SpeechLeveler } from "./speech-playback";
import { REALTIME_SAMPLE_RATE } from "./realtime-audio";
import { acquireAudio, type AudioLease } from "./shared-audio";

// Separately synthesized sentences of one reply get the same breathing pause as
// sentences inside one synthesis, not a 20ms splice.
export const SENTENCE_JOIN_SECONDS = 0.3;
// Enough for the output to settle before the first consonant, without an audible wait.
export const FIRST_BUFFER_SECONDS = 0.06;
// The microphone listens only after the Sphere has finished its thought; the bounded
// limit guarantees a lost audio event can never leave the child unheard.
export const MIC_REOPEN_MS = 220;
// After a statement that did not hand the word over, the rest of the reply is
// probably still on its way: keep waiting for it instead of listening.
export const MIC_CONTINUE_MS = 900;
export const MIC_GUARD_LIMIT_MS = 45_000;
// How long the microphone waits, closed, for the Sphere's greeting to begin.
export const GREETING_GUARD_MS = 12_000;
export function microphoneOpen(state: {
  muted: boolean;
  preparingStory?: boolean;
  handedOver?: boolean;
  speechBusy: boolean;
  sinceSpeechMs: number;
  guardedMs: number;
}) {
  if (state.muted || state.preparingStory) return false;
  if (state.guardedMs > MIC_GUARD_LIMIT_MS) return true;
  const wait = state.handedOver === false ? MIC_CONTINUE_MS : MIC_REOPEN_MS;
  return !state.speechBusy && state.sinceSpeechMs >= wait;
}

export class LiveSpeechPlayer {
  private context: AudioContext | null = null;
  private audio: AudioLease | null = null;
  private meter: AnalyserNode | null = null;
  private revision = 0;
  // Kept across interruptions: it is the same voice for the whole call.
  private leveler = new SpeechLeveler();
  // Whether the latest announced piece of the reply ended by handing the word over.
  handedOver = true;
  private chunks = new Map<number, string>();
  private pending = new Set<number>();
  private sources = new Set<AudioBufferSourceNode>();
  private chain = Promise.resolve();
  private nextTime = 0;
  private blockedBuffers: { buffer: AudioBuffer; handoff: boolean; stream?: number }[] = [];
  // The dialogue reply whose audio was scheduled last: its next piece joins seamlessly.
  private lastStream: number | undefined;
  constructor(private emit: (event: { type: string; [key: string]: unknown }) => void) {}
  unlock() {
    this.audio ??= acquireAudio();
    this.context = this.audio.context;
    if (!this.meter) {
      this.meter = this.context.createAnalyser();
      this.meter.fftSize = 256;
      this.meter.connect(this.audio.speech);
    }
    void this.context.resume().catch(() => this.emit({ type: "app.playback.blocked" }));
  }
  get busy() {
    return this.pending.size > 0 || this.sources.size > 0 || this.blockedBuffers.length > 0;
  }
  get speaking() {
    return [...this.sources].some(
      (source) => source.context.currentTime >= (this.startTimes.get(source) ?? Infinity),
    );
  }
  private startTimes = new Map<AudioBufferSourceNode, number>();
  amplitude(samples: Uint8Array<ArrayBuffer>) {
    if (!this.meter || !this.sources.size) return 0;
    this.meter.getByteTimeDomainData(samples);
    return Math.sqrt(
      samples.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / samples.length,
    );
  }
  receive(event: { type: string; [key: string]: unknown }) {
    const revision = event["revision"];
    if (event.type === "app.speech.interrupted" && typeof revision === "number") {
      this.interrupt(revision);
      return;
    }
    const id = event["sequence"];
    if (typeof revision !== "number" || revision < this.revision || typeof id !== "number") return;
    if (revision > this.revision) this.interrupt(revision);
    if (event.type === "app.speech.pending") {
      this.pending.add(id);
      this.handedOver = event["handover"] !== false;
      return;
    }
    if (event.type === "app.speech.end") {
      // In order with the audio before it: the reply is over and says who speaks next.
      this.chain = this.chain.then(() => {
        if (revision !== this.revision) return;
        this.pending.delete(id);
        this.handedOver = event["handover"] !== false;
      });
      return;
    }
    const stream = event.type === "app.speech.audio";
    if ((!stream && event.type !== "app.speech.chunk") || typeof event["data"] !== "string") return;
    this.chunks.set(id, (this.chunks.get(id) ?? "") + event["data"]);
    if (!event["final"]) return;
    const encoded = this.chunks.get(id);
    this.chunks.delete(id);
    if (!encoded) return;
    const handoff = event["handoff"] === true;
    this.chain = this.chain.then(async () => {
      if (revision !== this.revision) return;
      try {
        this.unlock();
        const ctx = this.context;
        if (!ctx) return;
        const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
        let buffer: AudioBuffer;
        if (stream) {
          // A dialogue reply stays pending until its end is announced.
          const samples = new Int16Array(bytes.buffer, 0, bytes.length >> 1);
          if (!samples.length) return;
          buffer = ctx.createBuffer(1, samples.length, REALTIME_SAMPLE_RATE);
          const channel = buffer.getChannelData(0);
          for (let i = 0; i < samples.length; i++) channel[i] = (samples[i] ?? 0) / 32768;
          this.leveler.apply(buffer, false);
        } else {
          buffer = await ctx.decodeAudioData(bytes.buffer);
          if (revision !== this.revision) return;
          this.leveler.apply(buffer);
          this.pending.delete(id);
        }
        if (ctx.state !== "running") {
          this.blockedBuffers.push({ buffer, handoff, ...(stream ? { stream: id } : {}) });
          this.emit({ type: "app.playback.blocked" });
        } else this.schedule(buffer, handoff, revision, stream ? id : undefined);
      } catch {
        if (revision === this.revision) {
          this.pending.delete(id);
          this.emit({
            type: "app.error",
            error: { message: "Не удалось воспроизвести голос Яндекса." },
          });
        }
      }
    });
  }
  private schedule(buffer: AudioBuffer, handoff: boolean, revision: number, stream?: number) {
    const ctx = this.context;
    if (!ctx || !this.meter) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.meter);
    // Small first-buffer reserve absorbs decoding/wire jitter; later buffers use
    // the existing audio clock, not a fresh delay at every sentence boundary.
    // Pieces of one dialogue reply are one recording and follow sample to sample.
    const joined = stream !== undefined && stream === this.lastStream;
    this.lastStream = stream;
    const start =
      this.nextTime > ctx.currentTime
        ? joined
          ? this.nextTime
          : Math.max(ctx.currentTime + 0.02, this.nextTime + SENTENCE_JOIN_SECONDS)
        : ctx.currentTime + FIRST_BUFFER_SECONDS;
    this.nextTime = start + buffer.duration;
    this.sources.add(source);
    this.startTimes.set(source, start);
    source.onended = () => {
      this.sources.delete(source);
      this.startTimes.delete(source);
      source.disconnect();
      if (revision !== this.revision) return;
      if (handoff) this.emit({ type: "app.speech.handoff.completed" });
    };
    source.start(start);
  }
  async resume() {
    this.unlock();
    await this.context?.resume();
    if (this.context?.state !== "running") return;
    const blocked = this.blockedBuffers.splice(0);
    blocked.forEach(({ buffer, handoff, stream }) =>
      this.schedule(buffer, handoff, this.revision, stream),
    );
    this.emit({ type: "app.playback.resumed" });
  }
  interrupt(revision = this.revision + 1) {
    this.revision = revision;
    this.sources.forEach((source) => {
      source.onended = null;
      try {
        source.stop();
      } catch {
        /* already ended */
      }
      source.disconnect();
    });
    this.sources.clear();
    this.startTimes.clear();
    this.pending.clear();
    this.handedOver = true;
    this.chunks.clear();
    this.chain = Promise.resolve();
    this.blockedBuffers = [];
    this.nextTime = 0;
    this.lastStream = undefined;
  }
  close() {
    this.interrupt();
    this.meter?.disconnect();
    this.audio?.release();
    this.audio = null;
    this.context = null;
    this.meter = null;
  }
}
