import { useCallback, useEffect, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ThinkingSpeechPlayer } from "@/lib/thinking-speech";
import { getWaitingSpeech } from "@/lib/sphere-story.functions";

// The road scene (or plain reminders) of one story request while it is being written.
export function useThinkingSpeech(requestId: string | null) {
  const player = useRef<ThinkingSpeechPlayer | null>(null);
  const level = useRef(0);
  const fetchLine = useServerFn(getWaitingSpeech);
  const unlock = useCallback(() => {
    player.current ??= new ThinkingSpeechPlayer();
    player.current.unlock();
  }, []);
  const stop = useCallback(() => player.current?.stop(), []);
  const finish = useCallback(() => player.current?.finish() ?? Promise.resolve(), []);
  useEffect(() => {
    if (!requestId) return;
    player.current ??= new ThinkingSpeechPlayer();
    player.current.unlock();
    player.current.start(async (index) => {
      const { audio, road } = await fetchLine({ data: { requestId, index } });
      if (!audio) return null;
      const binary = atob(audio);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return { bytes: bytes.buffer, road: road === true };
    });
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
  }, [requestId, stop, fetchLine]);
  useEffect(() => () => player.current?.close(), []);
  return { unlock, stop, finish, level };
}
