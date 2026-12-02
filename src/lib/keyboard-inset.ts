// The on-screen keyboard, as insets of the window for a screen pinned with `inset: 0`.
// Only differences between reported sizes are used, so a phone that reports every height
// short by its status bar still leaves the resting screen filling the whole window.

export type VisibleArea = { height: number; offsetTop: number };

/** Smaller differences are browser bars or rounding, never a keyboard. */
const KEYBOARD_MIN = 120;

/** How far the visible area sits inside a window of `layoutHeight`, in whole pixels. */
export function keyboardInsets(
  layoutHeight: number,
  view: VisibleArea,
): { top: number; bottom: number } {
  const covered = layoutHeight - view.height - view.offsetTop;
  if (covered < KEYBOARD_MIN) return { top: 0, bottom: 0 };
  return { top: Math.round(view.offsetTop), bottom: Math.round(covered) };
}
