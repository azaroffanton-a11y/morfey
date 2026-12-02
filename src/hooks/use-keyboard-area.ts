import { useCallback } from "react";
import { keyboardArea } from "@/lib/keyboard-area";

// For a screen pinned to the window (`position: fixed; inset: 0`): while an on-screen
// keyboard is shown the screen becomes the visible area above it, whatever has focus,
// through `data-keyboard` and the `--keyboard-top` / `--keyboard-height` it sets.
export function useKeyboardArea<T extends HTMLElement>() {
  return useCallback((element: T | null) => {
    const view = window.visualViewport;
    if (!element || !view) return;
    let shown = false;
    const apply = () => {
      if (Math.abs(view.scale - 1) > 0.01) return;
      const area = keyboardArea(document.documentElement.clientHeight, view);
      if (area) {
        element.style.setProperty("--keyboard-top", `${area.top}px`);
        element.style.setProperty("--keyboard-height", `${area.height}px`);
      }
      element.dataset["keyboard"] = String(area !== null);
      // iOS scrolls the window to reveal a focused field and can leave it there.
      if (shown && !area) window.scrollTo(0, 0);
      shown = area !== null;
    };
    apply();
    view.addEventListener("resize", apply);
    view.addEventListener("scroll", apply);
    return () => {
      view.removeEventListener("resize", apply);
      view.removeEventListener("scroll", apply);
    };
  }, []);
}
