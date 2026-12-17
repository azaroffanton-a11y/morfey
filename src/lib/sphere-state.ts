export type SphereState = "resting" | "thinking" | "speaking" | "listening" | "sleeping";

export const PARENT_HOLD_MS = 2000;
export const LISTENING_WINDOW_MS = 30000;

export const SPHERE_LABELS: Record<SphereState, string> = {
  resting: "Разбудить Морфея",
  sleeping: "Разбудить Морфея",
  thinking: "Морфей думает. Нажмите, чтобы остановить",
  speaking: "Морфей говорит. Нажмите, чтобы остановить",
  listening: "Морфей слушает. Нажмите, чтобы остановить",
};

export function createHoldGate(open: () => void, duration = PARENT_HOLD_MS) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const cancel = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  return {
    start() {
      if (timer !== null) return;
      timer = setTimeout(() => {
        timer = null;
        open();
      }, duration);
    },
    cancel,
  };
}
