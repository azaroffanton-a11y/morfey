// Browser-only, lazily acquired in a touch gesture. Each player owns its sources,
// not the context: releasing a conversation cannot close an ongoing story.
type Hub = {
  context: AudioContext;
  speech: GainNode;
  ambience: GainNode;
  compressor: DynamicsCompressorNode;
  owners: number;
};
export type AudioLease = {
  context: AudioContext;
  speech: GainNode;
  ambience: GainNode;
  release: () => void;
};
let hub: Hub | null = null;
let captures = 0;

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
      // Gentle peak control, not automatic gain recovery or a timbre effect.
      compressor.threshold.value = -9;
      compressor.knee.value = 6;
      compressor.ratio.value = 2;
      compressor.attack.value = 0.008;
      compressor.release.value = 0.18;
      speech.connect(compressor).connect(context.destination);
      ambience.connect(context.destination); // Music must not pump the speech compressor.
      hub = { context, speech, ambience, compressor, owners: 0 };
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
