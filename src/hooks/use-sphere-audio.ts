import { useCallback, useEffect, useRef, useState } from "react";
import welcome from "@/assets/sphere-welcome.asset.json";
import { localSound } from "@/lib/local-sound";
import { LISTENING_WINDOW_MS, type SphereState } from "@/lib/sphere-state";

export function useSphereAudio() {
  const [state, setState] = useState<SphereState>("resting");
  const [error, setError] = useState<string | null>(null);
  const level = useRef(0);
  const cleanup = useRef<() => void>(() => {});
  const epoch = useRef(0);
  const active = useRef(false);

  const stop = useCallback(() => {
    epoch.current += 1;
    active.current = false;
    cleanup.current();
    cleanup.current = () => {};
    level.current = 0;
    setState("resting");
  }, []);

  useEffect(() => {
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
      epoch.current += 1;
      cleanup.current();
    };
  }, [stop]);

  const toggle = useCallback(async () => {
    if (active.current) {
      stop();
      return;
    }
    setError(null);
    active.current = true;
    const session = ++epoch.current;
    setState("thinking");
    const audio = new Audio(localSound(welcome));
    audio.preload = "auto";
    let stream: MediaStream | null = null;
    let context: AudioContext | null = null;
    let frame = 0;
    let timeout: ReturnType<typeof setTimeout> | null = null;
    let micAnalyser: AnalyserNode | null = null;
    let speakerAnalyser: AnalyserNode | null = null;
    let micReady = false,
      speechEnded = false;
    let current: SphereState = "thinking";
    const isCurrent = () => epoch.current === session;
    const update = (next: SphereState) => {
      if (isCurrent()) {
        current = next;
        setState(next);
      }
    };
    cleanup.current = () => {
      audio.onended = null;
      audio.onplaying = null;
      audio.onerror = null;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      stream?.getTracks().forEach((track) => track.stop());
      cancelAnimationFrame(frame);
      if (timeout !== null) clearTimeout(timeout);
      if (context && context.state !== "closed") void context.close().catch(() => {});
    };

    function listen() {
      if (!isCurrent() || !speechEnded) return;
      if (micAnalyser && stream) {
        update("listening");
        timeout = setTimeout(stop, LISTENING_WINDOW_MS);
      } else if (micReady) stop();
      else update("thinking");
    }

    try {
      context = new AudioContext();
      speakerAnalyser = context.createAnalyser();
      speakerAnalyser.fftSize = 256;
      context.createMediaElementSource(audio).connect(speakerAnalyser);
      speakerAnalyser.connect(context.destination);
      void context.resume().catch(() => {});
      const samples = new Uint8Array(256);
      function measure() {
        if (!isCurrent()) return;
        const analyser = current === "listening" ? micAnalyser : speakerAnalyser;
        if (analyser) {
          analyser.getByteTimeDomainData(samples);
          let sum = 0;
          for (const value of samples) sum += ((value - 128) / 128) ** 2;
          level.current = Math.min(1, Math.sqrt(sum / samples.length) * 5);
        }
        frame = requestAnimationFrame(measure);
      }
      frame = requestAnimationFrame(measure);
    } catch {
      // Greeting remains usable even when Web Audio is unavailable.
    }

    if (navigator.mediaDevices?.getUserMedia && context) {
      const audioContext = context;
      void navigator.mediaDevices
        .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
        .then((input) => {
          if (!isCurrent()) {
            input.getTracks().forEach((track) => track.stop());
            return;
          }
          stream = input;
          micReady = true;
          micAnalyser = audioContext.createAnalyser();
          micAnalyser.fftSize = 256;
          audioContext.createMediaStreamSource(input).connect(micAnalyser);
          listen();
        })
        .catch(() => {
          if (!isCurrent()) return;
          micReady = true;
          setError(
            "Микрофон недоступен. Разрешите доступ в настройках браузера и коснитесь Морфея ещё раз.",
          );
          listen();
        });
    } else {
      micReady = true;
      setError("Этот браузер не поддерживает микрофон. Приветствие можно послушать без него.");
    }
    audio.onplaying = () => update("speaking");
    audio.onended = () => {
      speechEnded = true;
      listen();
    };
    audio.onerror = () => {
      if (isCurrent()) {
        stop();
        setError("Не удалось воспроизвести голос. Коснитесь Морфея, чтобы попробовать ещё раз.");
      }
    };
    try {
      await audio.play();
    } catch {
      if (isCurrent()) {
        stop();
        setError("Не удалось включить звук. Коснитесь Морфея ещё раз.");
      }
    }
  }, [stop]);

  return { state, error, level, toggle, stop };
}
