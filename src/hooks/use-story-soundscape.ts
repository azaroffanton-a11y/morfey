import { useCallback, useEffect, useMemo, useRef } from "react";
import { AudioDirector } from "@/lib/audio-engine";
import {
  breathDepth,
  crossedSoundCues,
  MIX,
  OUTRO_MS,
  outroFade,
  sceneSoundCues,
  timedSoundCues,
  type SoundCue,
  type SpokenScene,
} from "@/lib/story-soundscape";
import { speechGaps, speechTokens, spokenStartsWith } from "@/lib/spoken-words";
import type { StoryAmbience, StorySound } from "@/lib/story-sounds";
import type { Story } from "@/lib/types";

type SoundscapeOptions = {
  story: Story | null;
  scene: number;
  preparing: boolean;
  playing: boolean;
  speechLevel: { current: number };
  audio: { current: HTMLAudioElement | null };
  position?: { current: { elapsed: number; duration: number } };
  // Word timings of decoded scenes, keyed `${storyId}:${scene}`; absent for older recordings.
  spoken?: { current: Map<string, SpokenScene> };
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
    tailUntil.current = performance.now() + OUTRO_MS;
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
    let effectUntil = 0;
    const fired = new Set<number>();
    let timed: SoundCue[] = [];
    let timedFor = "";
    let gaps: { from: number; to: number }[] = [];
    let preparedFor: string | null = null;
    function measure(now: number) {
      frame = requestAnimationFrame(measure);
      const value = latest.current;
      const engine = director.current;
      const audio = value.audio.current;
      if (engine && now < tailUntil.current && !document.hidden) {
        engine.duck(false, outroFade(tailUntil.current - now));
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
      const final = Boolean(
        value.story &&
        !value.story.id.startsWith("early:") &&
        value.scene === value.story.scenes.length - 1,
      );
      const mood = final
        ? "calm"
        : (value.story?.scenes[value.scene]?.mood ?? value.story?.mood ?? "wonder");
      if (!wasActive) {
        began = now;
        wasActive = true;
      }
      // Fetch only this story's recordings, once, as soon as the story is known.
      if (value.story && preparedFor !== value.story.id) {
        preparedFor = value.story.id;
        const kinds = new Set<StorySound>();
        const places = new Set<StoryAmbience>();
        value.story.scenes.forEach((part, index) => {
          const prefix = index === 0 ? `${value.story?.title ?? ""}.` : "";
          for (const cue of sceneSoundCues(part.text, prefix, part.soundCues)) kinds.add(cue.kind);
          if (part.ambience) places.add(part.ambience);
        });
        engine.prepare(kinds, places);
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
      const nextKey = `${value.story?.id ?? "handoff"}:${value.scene}`;
      const narrating = value.playing && Boolean(value.story);
      const scene = narrating ? value.spoken?.current.get(nextKey) : undefined;
      // Timings can arrive after the scene started; place the cues again when they do.
      const timingKey = `${nextKey}:${duration > 0 ? 1 : 0}:${scene ? 1 : 0}`;
      if (timedFor !== timingKey) {
        timedFor = timingKey;
        // Recordings made before titles stopped being narrated still open with the title.
        const title = value.scene === 0 ? (value.story?.title ?? "") : "";
        const unspoken =
          scene && title && !spokenStartsWith(scene.words, title) ? speechTokens(title).length : 0;
        timed = timedSoundCues(value.cues, duration, scene, unspoken);
        gaps = scene ? speechGaps(scene.words, scene.lead, MIX.pause) : [];
      }
      if (now - lastDuck > 50) {
        // Decoded narration is known speech, including low-level syllables and punctuation;
        // only a real, word-timed pause between phrases lets the beds breathe, and a pause
        // an effect is sounding in belongs to that effect.
        const breath = now < effectUntil ? 0 : breathDepth(gaps, elapsed);
        engine.duck(
          value.playing || now < speechUntil,
          ending * Math.min(1, (now - began) / 450),
          breath,
        );
        lastDuck = now;
      }
      if (key !== nextKey) {
        key = nextKey;
        previous = elapsed;
        fired.clear();
        engine.setAmbience(narrating ? (value.story?.scenes[value.scene]?.ambience ?? null) : null);
      } else if (value.playing && (value.position || (audio && !audio.paused))) {
        for (const cue of crossedSoundCues(timed, previous, elapsed, duration, final)) {
          if (fired.has(cue.id)) continue;
          fired.add(cue.id);
          const skipped = engine.sfx(cue.kind, cue.count ?? 1);
          // Anonymous reason only: never the story text or anything about the child.
          if (skipped) console.debug("sound skipped", { kind: cue.kind, reason: skipped });
          else {
            pulse.current = 0.32;
            effectUntil = now + MIX.effectHold * 1000;
          }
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
