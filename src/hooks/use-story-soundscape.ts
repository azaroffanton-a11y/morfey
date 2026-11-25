import { useCallback, useEffect, useMemo, useRef } from "react";
import { AudioDirector } from "@/lib/audio-engine";
import { crossedSoundCues, sceneSoundCues } from "@/lib/story-soundscape";
import type { Story } from "@/lib/types";

type SoundscapeOptions = {
  story: Story | null;
  scene: number;
  preparing: boolean;
  playing: boolean;
  speechLevel: { current: number };
  audio: { current: HTMLAudioElement | null };
  position?: { current: { elapsed: number; duration: number } };
};

export function useStorySoundscape(options: SoundscapeOptions) {
  const director = useRef<AudioDirector | null>(null);
  const level = useRef(0);
  const pulse = useRef(0);
  const tailUntil = useRef(0);
  const cues = useMemo(() => {
    const part = options.story?.scenes[options.scene];
    return part
      ? sceneSoundCues(
          part.text,
          options.scene === 0 ? `${options.story?.title ?? ""}.` : "",
          part.soundCues,
        )
      : [];
  }, [options.story, options.scene]);
  const latest = useRef({ ...options, cues });
  latest.current = { ...options, cues };

  const unlock = useCallback(() => {
    tailUntil.current = 0;
    try {
      director.current ??= new AudioDirector();
      director.current.unlock();
    } catch {
      // Immersion is optional; never prevent the actual voice from playing.
      director.current?.stop();
      director.current = null;
    }
  }, []);
  const stop = useCallback(() => {
    tailUntil.current = 0;
    director.current?.stop();
    director.current = null;
    pulse.current = 0;
    level.current = 0;
  }, []);
  const finish = useCallback(() => {
    tailUntil.current = performance.now() + 2800;
    pulse.current = 0;
    level.current = 0;
  }, []);

  useEffect(() => {
    let frame = 0;
    let wasActive = false;
    let key = "";
    let previous = 0;
    let began = 0;
    let lastDuck = -1;
    let lastMood: Story["mood"] | null = null;
    let speechUntil = 0;
    const fired = new Set<number>();
    function measure(now: number) {
      frame = requestAnimationFrame(measure);
      const value = latest.current;
      const engine = director.current;
      const audio = value.audio.current;
      if (engine && now < tailUntil.current && !document.hidden) {
        engine.duck(false, 0.35 * Math.max(0, (tailUntil.current - now) / 2800));
        return;
      }
      if (tailUntil.current > 0) {
        stop();
        wasActive = false;
        return;
      }
      const active =
        !document.hidden &&
        (value.preparing || (value.playing && Boolean(value.position || (audio && !audio.paused))));
      if (!engine || !active) {
        if (wasActive) engine?.quiet();
        wasActive = false;
        lastDuck = -1;
        pulse.current = 0;
        level.current = 0;
        return;
      }
      const final = Boolean(value.story && value.scene === value.story.scenes.length - 1);
      const mood = final ? "calm" : (value.story?.mood ?? "wonder");
      if (!wasActive) {
        began = now;
        wasActive = true;
      }
      if (!engine.music) engine.startMusic(mood);
      else if (lastMood !== mood) engine.setMood(mood);
      lastMood = mood;
      const elapsed = value.position?.current.elapsed ?? audio?.currentTime ?? 0;
      const duration = value.position?.current.duration ?? audio?.duration ?? 0;
      const ending =
        final && Number.isFinite(duration) && duration > 0
          ? Math.max(0.35, Math.min(1, (duration - elapsed) / 12))
          : 1;
      // A quick attack / slow release protects speech and opens the bed in genuine pauses.
      if (value.speechLevel.current > 0.055) speechUntil = now + 650;
      if (now - lastDuck > 100) {
        // Decoded narration is known speech, including low-level syllables and punctuation.
        engine.duck(value.playing || now < speechUntil, ending * Math.min(1, (now - began) / 3000));
        lastDuck = now;
      }
      const nextKey = `${value.story?.id ?? "handoff"}:${value.scene}`;
      if (key !== nextKey) {
        key = nextKey;
        previous = elapsed;
        fired.clear();
      } else if (value.playing && (value.position || (audio && !audio.paused))) {
        for (const cue of crossedSoundCues(value.cues, previous, elapsed, duration, final)) {
          if (fired.has(cue.id)) continue;
          fired.add(cue.id);
          engine.sfx(cue.kind);
          pulse.current = 0.32;
        }
        previous = elapsed;
      }
      pulse.current *= 0.975;
      level.current = Math.min(
        1,
        value.speechLevel.current + 0.025 * ending * (0.5 + Math.sin(now / 1800) * 0.5),
      );
    }
    frame = requestAnimationFrame(measure);
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, [stop]);

  return { unlock, stop, finish, level, pulse };
}
