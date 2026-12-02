// The part of the window left visible while an on-screen keyboard is shown.
// The keyboard is the gap between the steady layout height (the root element's
// `clientHeight`) and the visual viewport; `innerHeight` is not used because
// installed iOS shrinks it partway while the keyboard is up.

export type VisualViewportBox = { height: number; offsetTop: number };

/** Smaller gaps are browser bars or a status bar the phone left out, never a keyboard. */
const KEYBOARD_MIN = 120;

/** The visible box in whole pixels while a keyboard is shown, otherwise `null`. */
export function keyboardArea(
  layoutHeight: number,
  view: VisualViewportBox,
): { top: number; height: number } | null {
  if (layoutHeight - view.height < KEYBOARD_MIN) return null;
  return { top: Math.round(view.offsetTop), height: Math.round(view.height) };
}
