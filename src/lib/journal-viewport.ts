// Where the pinned journal sits on a phone. The installed iOS app can keep reporting a
// shorter window after the keyboard closes, so the keyboard counts only while a field
// is being typed in, and an installed app remembers its full height from idle moments.

export type VisibleArea = { height: number; offsetTop: number };

const KEYBOARD_MIN = 100;

/** The full window height to trust: live in a browser tab, the tallest idle one once installed. */
export function fullWindowHeight(
  known: number,
  current: number,
  state: { installed: boolean; typing: boolean; turned: boolean },
): number {
  if (state.turned) return current;
  if (state.typing) return known;
  return state.installed ? Math.max(known, current) : current;
}

/** Whole-pixel box of the journal; `height: null` leaves the height to the stylesheet. */
export function journalBox(input: {
  full: number;
  view: VisibleArea;
  typing: boolean;
  installed: boolean;
}): { top: number; height: number | null; keyboard: boolean } {
  const { full, view, typing, installed } = input;
  const keyboard = typing && full - (view.height + view.offsetTop) > KEYBOARD_MIN;
  const top = Math.round(view.offsetTop);
  if (keyboard) return { top, height: Math.round(view.height), keyboard };
  return { top, height: installed ? Math.round(full) : null, keyboard };
}
