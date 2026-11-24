// Playback-only ending: keep the saved prose/audio intact and the last words audible.
export function narrationEnding(time: number, duration: number, finalScene: boolean) {
  if (!finalScene || !Number.isFinite(duration) || duration <= 0) return { volume: 1, rate: 1 };
  const window = Math.min(20, duration / 4);
  const progress = Math.min(1, Math.max(0, (time - (duration - window)) / window));
  const eased = progress * progress * (3 - 2 * progress);
  return { volume: 1 - 0.72 * eased, rate: 1 - 0.1 * eased };
}
