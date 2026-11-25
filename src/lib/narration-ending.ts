// Playback-only ending: keep the saved prose/audio intact and the last words audible.
export function narrationEnding(time: number, duration: number, finalScene: boolean) {
  if (!finalScene || !Number.isFinite(duration) || duration <= 0) return { volume: 1, rate: 1 };
  // Do not duck or pitch-shift the narrator. Only the separate music bed fades out.
  return { volume: 1, rate: 1 };
}
