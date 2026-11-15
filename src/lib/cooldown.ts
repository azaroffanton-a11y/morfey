export const COOLDOWN_HOURS = 18;
export const COOLDOWN_MS = COOLDOWN_HOURS * 60 * 60 * 1000;

/** Milliseconds until the next story may be created (0 = available now). */
export function msUntilNextStory(lastGeneratedAt: string | null | undefined, now: number = Date.now()): number {
  if (!lastGeneratedAt) return 0;
  const last = new Date(lastGeneratedAt).getTime();
  if (Number.isNaN(last)) return 0;
  return Math.max(0, last + COOLDOWN_MS - now);
}

export function canCreateStory(lastGeneratedAt: string | null | undefined, now: number = Date.now()) {
  return msUntilNextStory(lastGeneratedAt, now) === 0;
}

export function formatCountdown(ms: number) {
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(h)}:${p(m)}:${p(sec)}`;
}
