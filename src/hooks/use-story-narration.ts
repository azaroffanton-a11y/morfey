import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getNarrationSegment } from "@/lib/sphere-story.functions";
import { buildTimeline } from "@/lib/audio-engine";
import type { Story } from "@/lib/types";

export function useStoryNarration() {
  const getSegment = useServerFn(getNarrationSegment);
  const audioRef = useRef<HTMLAudioElement>(null);
  const level = useRef(0);
  const current = useRef<{ story: Story; scene: number } | null>(null);
  const cache = useRef(new Map<string, Promise<{ url: string }>>());
  const revision = useRef(0);
  const wantsPlay = useRef(false);
  const mounted = useRef(false);
  const context = useRef<AudioContext | null>(null);
  const analyser = useRef<AnalyserNode | null>(null);
  const frame = useRef(0);
  const [status, setStatus] = useState<
    "idle" | "buffering" | "playing" | "paused" | "ended" | "error"
  >("idle");
  const [scene, setScene] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const loader = useRef(getSegment);
  loader.current = getSegment;

  const unlock = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      if (!context.current) {
        const ctx = new AudioContext();
        context.current = ctx;
        const meter = ctx.createAnalyser();
        meter.fftSize = 256;
        ctx.createMediaElementSource(audio).connect(meter);
        meter.connect(ctx.destination);
        analyser.current = meter;
      }
      void context.current.resume().catch(() => {});
    } catch {
      /* Narration still works without the visual audio meter. */
    }
  }, []);

  function segment(story: Story, index: number) {
    const key = `${story.id}:${index}`;
    const cached = cache.current.get(key);
    if (cached) return cached;
    const pending = loader.current({ data: { storyId: story.id, scene: index } });
    cache.current.set(key, pending);
    return pending;
  }
  const open = useRef<
    (story: Story, index: number, offset: number, play: boolean) => Promise<void>
  >(async () => {});
  open.current = async (story, index, offset, play) => {
    const audio = audioRef.current;
    if (!audio || !story.scenes[index]) return;
    const version = ++revision.current;
    current.current = { story, scene: index };
    wantsPlay.current = play;
    audio.pause();
    setScene(index);
    setElapsed(offset);
    setDuration(0);
    setError(null);
    setBlocked(false);
    setStatus("buffering");
    try {
      const result = await segment(story, index);
      if (!mounted.current || version !== revision.current) return;
      audio.src = result.url;
      audio.load();
      if (offset > 0) {
        const seek = () => {
          if (version === revision.current)
            audio.currentTime = Math.min(offset, Math.max(0, audio.duration - 0.1));
        };
        audio.addEventListener("loadedmetadata", seek, { once: true });
      }
      if (wantsPlay.current) {
        try {
          await audio.play();
        } catch {
          if (version !== revision.current) return;
          wantsPlay.current = false;
          setBlocked(true);
          setStatus("paused");
        }
      } else setStatus("paused");
    } catch (problem) {
      if (!mounted.current || version !== revision.current) return;
      wantsPlay.current = false;
      setError(
        problem instanceof Error ? problem.message : "Голос не готов. Сказка сохранена в архиве.",
      );
      setStatus("error");
    }
  };

  const start = useCallback(
    (story: Story, index = 0, offset = 0, play = true) => {
      unlock();
      void open.current(story, index, offset, play);
    },
    [unlock],
  );
  const stop = useCallback(() => {
    revision.current++;
    wantsPlay.current = false;
    audioRef.current?.pause();
    if (audioRef.current) {
      audioRef.current.removeAttribute("src");
      audioRef.current.load();
    }
    current.current = null;
    level.current = 0;
    setStatus("idle");
    setError(null);
    setBlocked(false);
  }, []);
  const toggle = useCallback(() => {
    const audio = audioRef.current;
    const entry = current.current;
    if (!audio || !entry) return;
    if (wantsPlay.current) {
      wantsPlay.current = false;
      audio.pause();
      setStatus("paused");
      return;
    }
    unlock();
    setBlocked(false);
    wantsPlay.current = true;
    if (!audio.src || audio.ended) {
      void open.current(entry.story, entry.scene, 0, true);
      return;
    }
    void audio.play().catch(() => {
      wantsPlay.current = false;
      setBlocked(true);
      setStatus("paused");
    });
  }, [unlock]);
  const seek = useCallback((time: number) => {
    const entry = current.current;
    if (!entry) return;
    const { segments, total } = buildTimeline(entry.story);
    const bounded = Math.min(total - 0.1, Math.max(0, time));
    const target = segments.find((part) => part.start + part.dur > bounded) ?? segments.at(-1);
    if (!target) return;
    const beginning = segments.find((part) => part.scene === target.scene)?.start ?? 0;
    void open.current(entry.story, target.scene, bounded - beginning, wantsPlay.current);
  }, []);

  useEffect(() => {
    mounted.current = true;
    const audio = audioRef.current;
    if (!audio) return;
    const bytes = new Uint8Array(256);
    const measure = () => {
      const meter = analyser.current;
      if (meter && !audio.paused) {
        meter.getByteTimeDomainData(bytes);
        level.current = Math.min(
          1,
          Math.sqrt(
            bytes.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / bytes.length,
          ) * 5,
        );
      } else level.current = 0;
      frame.current = requestAnimationFrame(measure);
    };
    measure();
    const playing = () => {
      if (!wantsPlay.current) {
        audio.pause();
        return;
      }
      setStatus("playing");
      setBlocked(false);
      const entry = current.current;
      if (entry && entry.story.scenes[entry.scene + 1]) {
        // One-scene lookahead; early Stop never starts the remaining scenes.
        void segment(entry.story, entry.scene + 1).catch(() => {});
      }
    };
    const time = () => {
      setElapsed(audio.currentTime);
      if (Number.isFinite(audio.duration)) setDuration(audio.duration);
    };
    const waiting = () => {
      if (wantsPlay.current) setStatus("buffering");
    };
    const ended = () => {
      const entry = current.current;
      if (!entry || !wantsPlay.current) return;
      if (entry.story.scenes[entry.scene + 1])
        void open.current(entry.story, entry.scene + 1, 0, true);
      else {
        wantsPlay.current = false;
        setStatus("ended");
        level.current = 0;
      }
    };
    const failed = () => {
      if (!current.current || !audio.getAttribute("src")) return;
      wantsPlay.current = false;
      setError("Звук прервался. Сказка сохранена; её можно продолжить в архиве.");
      setStatus("error");
    };
    audio.addEventListener("playing", playing);
    audio.addEventListener("timeupdate", time);
    audio.addEventListener("loadedmetadata", time);
    audio.addEventListener("waiting", waiting);
    audio.addEventListener("ended", ended);
    audio.addEventListener("error", failed);
    const hide = () => {
      wantsPlay.current = false;
      audio.pause();
    };
    window.addEventListener("pagehide", hide);
    return () => {
      mounted.current = false;
      revision.current++;
      wantsPlay.current = false;
      audio.pause();
      cancelAnimationFrame(frame.current);
      audio.removeEventListener("playing", playing);
      audio.removeEventListener("timeupdate", time);
      audio.removeEventListener("loadedmetadata", time);
      audio.removeEventListener("waiting", waiting);
      audio.removeEventListener("ended", ended);
      audio.removeEventListener("error", failed);
      window.removeEventListener("pagehide", hide);
      if (context.current) void context.current.close().catch(() => {});
    };
  }, []);
  return {
    audioRef,
    level,
    status,
    scene,
    elapsed,
    duration,
    error,
    blocked,
    start,
    stop,
    toggle,
    seek,
    unlock,
  };
}
