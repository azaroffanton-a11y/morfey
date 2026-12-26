import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getNarrationSegment } from "@/lib/sphere-story.functions";
import { buildTimeline } from "@/lib/audio-engine";
import type { Story } from "@/lib/types";
import { narrationPlaybackBuffer, trimmedLead } from "@/lib/speech-playback";
import { prefetchNarrationScenes } from "@/lib/narration-prefetch";
import { acquireAudio, audioIsCurrent, type AudioLease } from "@/lib/shared-audio";
import { readSpokenWords } from "@/lib/spoken-words";
import type { SpokenScene } from "@/lib/story-soundscape";

type Status = "idle" | "buffering" | "playing" | "paused" | "ended" | "error";
type Slot = {
  node: AudioBufferSourceNode;
  buffer: AudioBuffer;
  scene: number;
  start: number;
  offset: number;
};

export function useStoryNarration() {
  const getSegment = useServerFn(getNarrationSegment);
  const loader = useRef(getSegment);
  loader.current = getSegment;
  const audioRef = useRef<HTMLAudioElement>(null); // Native fallback only, never rerouted through Web Audio.
  const positionRef = useRef({ elapsed: 0, duration: 0 });
  const level = useRef(0);
  const current = useRef<{ story: Story; scene: number } | null>(null);
  const cache = useRef(new Map<string, Promise<{ url: string }>>());
  const decoded = useRef(new Map<string, Promise<AudioBuffer>>());
  const downloads = useRef(new Map<string, Promise<ArrayBuffer>>());
  // Word timings found inside each recording, on the trimmed playback clock.
  const spoken = useRef(new Map<string, SpokenScene>());
  const preparations = useRef(new Map<string, Promise<void>>());
  const preparationRevision = useRef(0);
  const preparationStory = useRef<string | null>(null);
  const context = useRef<AudioContext | null>(null);
  const audioLease = useRef<AudioLease | null>(null);
  const analyser = useRef<AnalyserNode | null>(null);
  const sound = useRef<Slot | null>(null);
  const nextSound = useRef<Slot | null>(null);
  const revision = useRef(0);
  const wantsPlay = useRef(false);
  const mounted = useRef(false);
  const [status, setStatus] = useState<Status>("idle");
  const [scene, setScene] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);

  const unlock = useCallback(() => {
    if (typeof AudioContext === "undefined") return;
    try {
      if (audioLease.current && !audioIsCurrent(audioLease.current)) {
        // The sound was rebuilt after an interruption; decoded scenes stay usable.
        analyser.current?.disconnect();
        audioLease.current.release();
        audioLease.current = null;
        context.current = null;
        analyser.current = null;
      }
      if (!context.current || context.current.state === "closed") {
        audioLease.current ??= acquireAudio();
        const ctx = audioLease.current.context;
        const meter = ctx.createAnalyser();
        meter.fftSize = 256;
        meter.connect(audioLease.current.speech);
        context.current = ctx;
        analyser.current = meter;
      }
      void context.current.resume().catch(() => setBlocked(true));
    } catch {
      /* Use the native audio fallback when Web Audio itself is unavailable. */
    }
  }, []);

  function segment(story: Story, index: number) {
    const key = `${story.id}:${index}`;
    const existing = cache.current.get(key);
    if (existing) return existing;
    if (story.id.startsWith("early:"))
      return Promise.reject(new Error("Продолжение ещё готовится."));
    const pending = loader.current({ data: { storyId: story.id, scene: index } });
    cache.current.set(key, pending); // Failed or unknown paid outcomes are not replayed.
    return pending;
  }
  function buffer(story: Story, index: number) {
    const key = `${story.id}:${index}`;
    const existing = decoded.current.get(key);
    if (existing) return existing;
    const ctx = context.current;
    if (!ctx) return Promise.reject(new Error("Звук не готов."));
    const pending = download(story, index).then(async (bytes) => {
      const words = readSpokenWords(bytes);
      const data = await ctx.decodeAudioData(bytes.slice(0));
      if (!data.duration) throw new Error("Пустая запись голоса.");
      const ready = narrationPlaybackBuffer(
        ctx,
        data,
        !story.id.startsWith("early:") && index === story.scenes.length - 1,
      );
      if (words.length) spoken.current.set(key, { words, lead: trimmedLead(ready) });
      return ready;
    });
    decoded.current.set(key, pending);
    return pending;
  }
  function download(story: Story, index: number) {
    const key = `${story.id}:${index}`;
    const existing = downloads.current.get(key);
    if (existing) return existing;
    const pending = segment(story, index).then(async ({ url }) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Не удалось загрузить сохранённый голос.");
      return response.arrayBuffer();
    });
    downloads.current.set(key, pending);
    return pending;
  }
  const prepare = useCallback((story: Story, index = 0): Promise<void> => {
    if (preparationStory.current !== story.id) {
      preparationRevision.current++;
      preparationStory.current = story.id;
    }
    const generation = preparationRevision.current;
    const key = `${generation}:${story.id}:${index}`;
    const existing = preparations.current.get(key);
    if (existing) return existing;
    const active = () => mounted.current && preparationRevision.current === generation;
    const load = (next: number) => (context.current ? download(story, next) : segment(story, next));
    const pending = (async () => {
      if (story.id.startsWith("early:")) {
        await load(0);
        if (context.current && active()) await buffer(story, 0);
        return;
      }
      // Only the scene about to sound is waited for. The rest are requested two at a
      // time, in order, while it plays; a failed later scene surfaces when reached.
      void prefetchNarrationScenes(index, story.scenes.length, load, active);
      await load(index);
      if (context.current && active()) await buffer(story, index);
    })();
    preparations.current.set(key, pending);
    return pending;
  }, []);
  function silence() {
    for (const slot of [sound.current, nextSound.current]) {
      if (!slot) continue;
      slot.node.onended = null;
      try {
        slot.node.stop();
      } catch {
        /* already stopped */
      }
      slot.node.disconnect();
    }
    sound.current = nextSound.current = null;
    audioRef.current?.pause();
    level.current = 0;
  }
  const open = useRef<
    (story: Story, index: number, offset: number, play: boolean) => Promise<void>
  >(async () => {});
  const lookahead = useRef<(story: Story, slot: Slot, version: number) => void>(() => {});
  function createSlot(
    story: Story,
    index: number,
    data: AudioBuffer,
    start: number,
    offset: number,
    version: number,
  ): Slot | null {
    const ctx = context.current;
    const meter = analyser.current;
    if (!ctx || !meter) return null;
    const node = ctx.createBufferSource();
    node.buffer = data;
    node.connect(meter); // Common speech bus, with no scene/final-word attenuation.
    const slot = { node, buffer: data, scene: index, start, offset };
    node.onended = () => {
      node.disconnect();
      if (
        !mounted.current ||
        revision.current !== version ||
        !wantsPlay.current ||
        sound.current !== slot
      )
        return;
      // A streamed opening can be promoted to the saved story while it is
      // sounding. Resolve its continuation now, not from the old one-scene closure.
      const latestStory = current.current?.story ?? story;
      const next = nextSound.current;
      if (next) {
        sound.current = next;
        nextSound.current = null;
        current.current = { story: latestStory, scene: next.scene };
        positionRef.current = { elapsed: 0, duration: next.buffer.duration };
        setScene(next.scene);
        setElapsed(0);
        setDuration(next.buffer.duration);
        decoded.current.delete(`${story.id}:${index}`);
        lookahead.current(latestStory, next, version);
      } else if (latestStory.scenes[index + 1]) void open.current(latestStory, index + 1, 0, true);
      else if (latestStory.id.startsWith("early:")) {
        sound.current = null;
        positionRef.current.elapsed = data.duration;
        setElapsed(data.duration);
        setStatus("buffering");
        level.current = 0;
      } else {
        sound.current = null;
        wantsPlay.current = false;
        positionRef.current.elapsed = data.duration;
        setElapsed(data.duration);
        setStatus("ended");
        level.current = 0;
      }
    };
    node.start(start, offset);
    return slot;
  }
  lookahead.current = (story, slot, version) => {
    if (!story.scenes[slot.scene + 1]) return;
    // Two decoded scenes ahead; paid preparation of the entire remainder runs separately.
    if (story.scenes[slot.scene + 2]) void buffer(story, slot.scene + 2).catch(() => {});
    // Load AND decode the next scene now; schedule it on the same audio clock.
    void buffer(story, slot.scene + 1)
      .then((data) => {
        if (
          !mounted.current ||
          revision.current !== version ||
          !wantsPlay.current ||
          sound.current !== slot
        )
          return;
        const ctx = context.current;
        if (!ctx) return;
        const start = slot.start + slot.buffer.duration - slot.offset;
        // If the boundary was reached while decoding, schedule now instead of discarding
        // a ready buffer and reopening the scene with a second asynchronous transition.
        const scheduled = Math.max(start, ctx.currentTime);
        nextSound.current = createSlot(story, slot.scene + 1, data, scheduled, 0, version);
      })
      .catch(() => {}); // Current narration continues; surface a failed next scene only when reached.
  };
  open.current = async (story, index, offset, play) => {
    if (!story.scenes[index]) return;
    const version = ++revision.current;
    silence();
    current.current = { story, scene: index };
    wantsPlay.current = play;
    positionRef.current = { elapsed: offset, duration: 0 };
    setScene(index);
    setElapsed(offset);
    setDuration(0);
    setError(null);
    setBlocked(false);
    setStatus("buffering");
    try {
      // Scene changes and pause invalidate playback scheduling, not story preparation.
      await prepare(story, index);
      if (!mounted.current || version !== revision.current) return;
      const ctx = context.current;
      if (ctx) {
        const data = await buffer(story, index);
        if (!mounted.current || version !== revision.current) return;
        positionRef.current.duration = data.duration;
        setDuration(data.duration);
        if (!wantsPlay.current) {
          setStatus("paused");
          return;
        }
        await ctx.resume();
        if (!mounted.current || version !== revision.current) return;
        if (ctx.state !== "running") {
          wantsPlay.current = false;
          setBlocked(true);
          setStatus("paused");
          return;
        }
        const bounded = Math.min(offset, Math.max(0, data.duration - 0.01));
        const playingStory = current.current?.story ?? story;
        const slot = createSlot(
          playingStory,
          index,
          data,
          ctx.currentTime + 0.015,
          bounded,
          version,
        );
        if (!slot) throw new Error("Звук не готов.");
        sound.current = slot;
        setStatus("playing");
        lookahead.current(playingStory, slot, version);
      } else {
        const audio = audioRef.current;
        if (!audio) return;
        const { url } = await segment(story, index);
        if (!mounted.current || version !== revision.current) return;
        audio.volume = 1;
        audio.playbackRate = 1;
        audio.preservesPitch = true;
        audio.src = url;
        audio.load();
        if (offset > 0)
          audio.addEventListener(
            "loadedmetadata",
            () => {
              if (revision.current === version)
                audio.currentTime = Math.min(offset, Math.max(0, audio.duration - 0.01));
            },
            { once: true },
          );
        if (wantsPlay.current) {
          try {
            await audio.play();
          } catch {
            if (revision.current === version) {
              wantsPlay.current = false;
              setBlocked(true);
              setStatus("paused");
            }
          }
        } else setStatus("paused");
      }
    } catch (problem) {
      if (!mounted.current || version !== revision.current) return;
      wantsPlay.current = false;
      setError(problem instanceof Error ? problem.message : "Голос не готов. Сказка сохранена.");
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
  const seedOpening = useCallback((story: Story, url: string) => {
    cache.current.set(`${story.id}:0`, Promise.resolve({ url }));
  }, []);
  const promote = useCallback((story: Story) => {
    const entry = current.current;
    // The same prose, whatever spacing the saved copy came back with.
    const prose = (value: Story) => (value.scenes[0]?.text ?? "").replace(/\s+/gu, " ").trim();
    if (!entry?.story.id.startsWith("early:") || prose(entry.story) !== prose(story)) return false;
    const oldKey = `${entry.story.id}:0`;
    const key = `${story.id}:0`;
    const audio = cache.current.get(oldKey);
    const bytes = downloads.current.get(oldKey);
    const data = decoded.current.get(oldKey);
    const words = spoken.current.get(oldKey);
    if (audio) cache.current.set(key, audio);
    if (bytes) downloads.current.set(key, bytes);
    if (data) decoded.current.set(key, data);
    if (words) spoken.current.set(key, words);
    current.current = { story, scene: entry.scene };
    if (sound.current && wantsPlay.current)
      lookahead.current(story, sound.current, revision.current);
    else if (
      wantsPlay.current &&
      positionRef.current.duration > 0 &&
      positionRef.current.elapsed >= positionRef.current.duration &&
      story.scenes[1]
    )
      void open.current(story, 1, 0, true);
    else if (
      wantsPlay.current &&
      positionRef.current.duration > 0 &&
      positionRef.current.elapsed >= positionRef.current.duration
    ) {
      wantsPlay.current = false;
      setStatus("ended");
    }
    return true;
  }, []);
  const stop = useCallback(() => {
    revision.current++;
    preparationRevision.current++;
    preparationStory.current = null;
    wantsPlay.current = false;
    silence();
    current.current = null;
    const audio = audioRef.current;
    if (audio) {
      audio.removeAttribute("src");
      audio.load();
      audio.volume = 1;
      audio.playbackRate = 1;
    }
    positionRef.current = { elapsed: 0, duration: 0 };
    setStatus("idle");
    setError(null);
    setBlocked(false);
  }, []);
  // Stops the voice where it is and keeps the place; resume() goes on from that word.
  const pause = useCallback(() => {
    if (!current.current || !wantsPlay.current) return;
    const slot = sound.current;
    if (slot && context.current)
      positionRef.current.elapsed = Math.min(
        slot.buffer.duration,
        slot.offset + Math.max(0, context.current.currentTime - slot.start),
      );
    else if (audioRef.current && !context.current)
      positionRef.current.elapsed = audioRef.current.currentTime;
    revision.current++;
    wantsPlay.current = false;
    silence();
    setElapsed(positionRef.current.elapsed);
    setStatus("paused");
  }, []);
  const resume = useCallback(() => {
    const entry = current.current;
    if (!entry || wantsPlay.current) return;
    unlock();
    void open.current(entry.story, entry.scene, positionRef.current.elapsed, true);
  }, [unlock]);
  const retry = useCallback(() => {
    const entry = current.current;
    if (!entry || wantsPlay.current || entry.story.id.startsWith("early:")) return;
    const key = `${entry.story.id}:${entry.scene}`;
    cache.current.set(key, loader.current({ data: { storyId: entry.story.id, scene: entry.scene, retry: true } }));
    downloads.current.delete(key);
    decoded.current.delete(key);
    preparations.current.clear();
    unlock();
    void open.current(entry.story, entry.scene, positionRef.current.elapsed, true);
  }, [unlock]);
  const toggle = useCallback(() => {
    if (wantsPlay.current) pause();
    else resume();
  }, [pause, resume]);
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
    let frame = 0;
    let lastUpdate = 0;
    const bytes = new Uint8Array(256);
    const measure = (now: number) => {
      const slot = sound.current;
      const ctx = context.current;
      if (slot && ctx && wantsPlay.current) {
        positionRef.current = {
          elapsed: Math.min(
            slot.buffer.duration,
            slot.offset + Math.max(0, ctx.currentTime - slot.start),
          ),
          duration: slot.buffer.duration,
        };
        analyser.current?.getByteTimeDomainData(bytes);
        level.current = Math.min(
          1,
          Math.sqrt(bytes.reduce((sum, v) => sum + ((v - 128) / 128) ** 2, 0) / bytes.length) * 5,
        );
        if (now - lastUpdate > 200) {
          setElapsed(positionRef.current.elapsed);
          lastUpdate = now;
        }
      }
      frame = requestAnimationFrame(measure);
    };
    frame = requestAnimationFrame(measure);
    const audio = audioRef.current;
    const playing = () => {
      if (!wantsPlay.current) {
        audio?.pause();
        return;
      }
      setStatus("playing");
      setBlocked(false);
      const entry = current.current;
      if (entry?.story.scenes[entry.scene + 1])
        void segment(entry.story, entry.scene + 1).catch(() => {});
    };
    const time = () => {
      if (!audio || context.current) return;
      positionRef.current = {
        elapsed: audio.currentTime,
        duration: Number.isFinite(audio.duration) ? audio.duration : 0,
      };
      setElapsed(audio.currentTime);
      setDuration(positionRef.current.duration);
    };
    const ended = () => {
      const entry = current.current;
      if (!entry || !wantsPlay.current || context.current) return;
      if (entry.story.scenes[entry.scene + 1])
        void open.current(entry.story, entry.scene + 1, 0, true);
      else {
        if (entry.story.id.startsWith("early:")) {
          setStatus("buffering");
          level.current = 0;
          return;
        }
        wantsPlay.current = false;
        setStatus("ended");
        level.current = 0;
      }
    };
    const waiting = () => {
      if (wantsPlay.current && !context.current) setStatus("buffering");
    };
    const failed = () => {
      if (current.current && audio?.getAttribute("src") && !context.current) {
        wantsPlay.current = false;
        setError("Звук прервался. Текст сказки сохранён.");
        setStatus("error");
      }
    };
    const listeners = {
      playing,
      timeupdate: time,
      loadedmetadata: time,
      waiting,
      ended,
      error: failed,
    };
    Object.entries(listeners).forEach(([event, handler]) =>
      audio?.addEventListener(event, handler),
    );
    const hide = () => {
      revision.current++;
      preparationRevision.current++;
      wantsPlay.current = false;
      silence();
    };
    window.addEventListener("pagehide", hide);
    return () => {
      mounted.current = false;
      hide();
      cancelAnimationFrame(frame);
      Object.entries(listeners).forEach(([event, handler]) =>
        audio?.removeEventListener(event, handler),
      );
      window.removeEventListener("pagehide", hide);
      analyser.current?.disconnect();
      audioLease.current?.release();
      audioLease.current = null;
      context.current = null;
      analyser.current = null;
      decoded.current.clear();
      spoken.current.clear();
      downloads.current.clear();
      preparations.current.clear();
    };
  }, []);
  return {
    audioRef,
    positionRef,
    spokenRef: spoken,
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
    pause,
    resume,
    retry,
    seek,
    unlock,
    prepare,
    seedOpening,
    promote,
  };
}
