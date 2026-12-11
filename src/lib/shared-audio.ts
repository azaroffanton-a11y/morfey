// Browser-only, lazily acquired in a touch gesture. Each player owns its sources,
// not the context: releasing a conversation cannot close an ongoing story.
type Hub = {
  context: AudioContext;
  speech: GainNode;
  ambience: GainNode;
  compressor: DynamicsCompressorNode;
  extras: AudioNode[];
  owners: number;
};
export type AudioLease = {
  context: AudioContext;
  speech: GainNode;
  ambience: GainNode;
  release: () => void;
};
// The approved listening reference, as one versioned setting for every spoken mode:
// dialogue, greeting, handoff, waiting reminders and narration share this tone and room.
// Either layer can be switched off without touching stored stories or recordings.
export const VOICE_CHAIN = {
  version: 2,
  tone: true,
  room: true,
  // [frequency Hz, gain dB, Q]: a little warmth, softer upper-mid edge and sibilance.
  bands: [
    [170, 2.2, 0.9],
    [3300, -2.5, 1.2],
    [6800, -1.5, 1.5],
  ],
  // [delay s, level]: short early reflections only, so the voice stays close and centred.
  taps: [
    [0.019, 0.14],
    [0.037, 0.1],
    [0.061, 0.07],
    [0.089, 0.045],
  ],
  roomLevel: 0.35,
} as const;

// Returns the last tone node; the caller connects it onward. Nodes are created before any
// connection, so an unsupported browser keeps the plain chain instead of a half-built one.
function voiceTone(context: AudioContext, speech: GainNode, extras: AudioNode[]): AudioNode {
  if (!VOICE_CHAIN.tone) return speech;
  try {
    const rumble = context.createBiquadFilter();
    rumble.type = "highpass";
    rumble.frequency.value = 75;
    const bands = VOICE_CHAIN.bands.map(([frequency, gain, q]) => {
      const band = context.createBiquadFilter();
      band.type = "peaking";
      band.frequency.value = frequency;
      band.gain.value = gain;
      band.Q.value = q;
      return band;
    });
    const nodes = [rumble, ...bands];
    let tail: AudioNode = speech;
    for (const node of nodes) {
      tail.connect(node);
      tail = node;
    }
    extras.push(...nodes);
    return tail;
  } catch {
    return speech;
  }
}

function voiceRoom(context: AudioContext, source: AudioNode, extras: AudioNode[]) {
  if (!VOICE_CHAIN.room) return;
  try {
    const low = context.createBiquadFilter();
    low.type = "highpass";
    low.frequency.value = 240;
    const high = context.createBiquadFilter();
    high.type = "lowpass";
    high.frequency.value = 4600;
    const out = context.createGain();
    out.gain.value = VOICE_CHAIN.roomLevel;
    const taps = VOICE_CHAIN.taps.map(([time, level]) => {
      const delay = context.createDelay(0.2);
      delay.delayTime.value = time;
      const gain = context.createGain();
      gain.gain.value = level;
      return { delay, gain };
    });
    for (const { delay, gain } of taps) {
      source.connect(delay);
      delay.connect(gain);
      gain.connect(low);
    }
    low.connect(high);
    high.connect(out);
    out.connect(context.destination);
    extras.push(low, high, out, ...taps.flatMap(({ delay, gain }) => [delay, gain]));
  } catch {
    // The room is optional; the dry voice is already connected.
  }
}

let hub: Hub | null = null;
let captures = 0;

// A phone call or another app takes the sound away: the clock stops without anyone
// here asking. Reported once it has stayed stopped, so a brief route change is ignored.
export const AUDIO_INTERRUPTION_MS = 1_200;
const interruptionListeners = new Set<() => void>();
export function onAudioInterrupted(listener: () => void) {
  interruptionListeners.add(listener);
  return () => void interruptionListeners.delete(listener);
}
function watchInterruption(context: AudioContext) {
  if (typeof context.addEventListener !== "function") return;
  let ran = context.state === "running";
  let timer: ReturnType<typeof setTimeout> | undefined;
  context.addEventListener("statechange", () => {
    clearTimeout(timer);
    if (context.state === "running") {
      ran = true;
      return;
    }
    if (!ran || context.state === "closed" || hub?.context !== context) return;
    timer = setTimeout(() => {
      if (hub?.context !== context || context.state === "running" || context.state === "closed")
        return;
      interruptionListeners.forEach((listener) => listener());
    }, AUDIO_INTERRUPTION_MS);
  });
}

// Whether a lease still belongs to the sound in use; false after resetAudio().
export function audioIsCurrent(lease: AudioLease) {
  return hub?.context === lease.context;
}

// After an interruption a phone may keep the old sound in its call route (quiet, narrow).
// Called in the touch that continues the evening: the old sound is closed and the next
// acquireAudio() builds a fresh one. Holders of an old lease renew it when they unlock.
export function resetAudio() {
  const old = hub;
  hub = null;
  if (!old) return;
  if (old.context.state !== "closed") void old.context.close().catch(() => {});
}

function sessionType(type: "auto" | "playback") {
  if (typeof navigator === "undefined") return;
  const session = (
    navigator as Navigator & {
      audioSession?: { type: string };
    }
  ).audioSession;
  try {
    if (session) session.type = type;
  } catch {
    // An optional routing hint, never a promise of hardware volume/route.
  }
}

export function acquireAudio(): AudioLease {
  if (!hub || hub.context.state === "closed") {
    const context = new AudioContext({ latencyHint: "interactive" });
    try {
      const speech = context.createGain();
      const ambience = context.createGain();
      const compressor = context.createDynamicsCompressor();
      // A peak guard only. Levelled speech sits well below the threshold, so the gain
      // is not ridden up and down on every syllable (audible as a jerky, dipping voice).
      compressor.threshold.value = -5;
      compressor.knee.value = 4;
      compressor.ratio.value = 3;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.25;
      const extras: AudioNode[] = [];
      const voice = voiceTone(context, speech, extras);
      voice.connect(compressor).connect(context.destination);
      voiceRoom(context, voice, extras);
      ambience.connect(context.destination); // Music must not pump the speech compressor.
      hub = { context, speech, ambience, compressor, extras, owners: 0 };
      watchInterruption(context);
    } catch (error) {
      void context.close().catch(() => {});
      throw error;
    }
  }
  const owned = hub;
  owned.owners++;
  sessionType(captures ? "auto" : "playback");
  let released = false;
  return {
    context: owned.context,
    speech: owned.speech,
    ambience: owned.ambience,
    release() {
      if (released) return;
      released = true;
      if (--owned.owners > 0) return;
      owned.speech.disconnect();
      owned.ambience.disconnect();
      owned.compressor.disconnect();
      owned.extras.forEach((node) => node.disconnect());
      if (hub === owned) hub = null;
      if (owned.context.state !== "closed") void owned.context.close().catch(() => {});
    },
  };
}

// Call before requesting capture and release only after all mic/peer tracks stop.
export function beginAudioCapture() {
  captures++;
  sessionType("auto");
  let released = false;
  return () => {
    if (released) return;
    released = true;
    captures = Math.max(0, captures - 1);
    if (!captures) {
      sessionType("playback");
      // Some phones suspend an existing clock on capture-route changes.
      if (hub) void hub.context.resume().catch(() => {});
    }
  };
}
