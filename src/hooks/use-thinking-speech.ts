import { useCallback, useEffect, useRef } from "react";
import { ThinkingSpeechPlayer } from "@/lib/thinking-speech";

export function useThinkingSpeech(enabled: boolean, seed: string) {
  const player = useRef<ThinkingSpeechPlayer | null>(null);
  const level = useRef(0);
  const unlock = useCallback(() => {
    player.current ??= new ThinkingSpeechPlayer();
    player.current.unlock();
  }, []);
  const stop = useCallback(() => player.current?.stop(), []);
  const finish = useCallback(() => player.current?.finish() ?? Promise.resolve(), []);
  useEffect(() => {
    if (!enabled) return;
    player.current ??= new ThinkingSpeechPlayer();
    player.current.unlock();
    player.current.start(seed);
    let frame = 0;
    const measure = () => {
      level.current = player.current?.level.current ?? 0;
      frame = requestAnimationFrame(measure);
    };
    frame = requestAnimationFrame(measure);
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    return () => {
      stop();
      cancelAnimationFrame(frame);
      level.current = 0;
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
    };
  }, [enabled, seed, stop]);
  useEffect(() => () => player.current?.close(), []);
  return { unlock, stop, finish, level };
}
