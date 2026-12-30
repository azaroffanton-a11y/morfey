import { ClientOnly, useNavigate, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
import { ParentLock } from "@/components/ParentLock";
import { useAccount } from "@/components/AccountSession";
import { useLiveVoice } from "@/hooks/use-live-voice";
import { useStoryNarration } from "@/hooks/use-story-narration";
import { useThinkingSpeech } from "@/hooks/use-thinking-speech";
import { useStorySoundscape } from "@/hooks/use-story-soundscape";
import { supabase } from "@/integrations/supabase/client";
import { SPHERE_LABELS, createHoldGate } from "@/lib/sphere-state";
import {
  loadSphereStory,
  saveEarlyPlayback,
  saveSpherePlayback,
} from "@/lib/sphere-story.functions";
import { awaitSphereStory } from "@/lib/story-wait";
import { loadUniverse } from "@/lib/universe.functions";
import { replaceUniverse, useUniverse } from "@/lib/store";
import type { Story } from "@/lib/types";
import { HANDOFF_SAFETY_MS } from "@/lib/child-conversation";
import { onAudioInterrupted, resetAudio } from "@/lib/shared-audio";

const SphereScene = lazy(() => import("@/components/SphereScene"));
const placeholder = (
  <div className="sphere-scene" aria-hidden="true" />
);
type Restored = Awaited<ReturnType<typeof loadSphereStory>>;

export function SphereExperience({ restored = null, interruptedTalk = false }: {
  restored?: Restored;
  interruptedTalk?: boolean;
}) {
  const { user, ready } = useAccount();
  const reducedMotion = useReducedMotion();
  const world = useUniverse();
  const refresh = useServerFn(loadUniverse);
  const restore = useServerFn(loadSphereStory);
  const save = useServerFn(saveSpherePlayback);
  const saveEarly = useServerFn(saveEarlyPlayback);
  const [notice, setNotice] = useState<string | null>(null);
  const [mode, setMode] = useState<"idle" | "handoff" | "creating" | "resume" | "story" | "sleep">(
    "idle",
  );
  const [story, setStory] = useState<Story | null>(null);
  const [holding, setHolding] = useState(false);
  // The evening was cut short (a phone call, another app, a lost link): everything
  // stands still under the pause screen until «Продолжить».
  const [paused, setPaused] = useState(interruptedTalk);
  const pausedRef = useRef(interruptedTalk);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const interrupt = useRef<(cause?: "offline") => void>(() => {});
  const request = useRef<string | null>(null);
  const narration = useStoryNarration();
  const [transitionMusic, setTransitionMusic] = useState(false);
  const prepare = useRef<(id: string, keepGreeting?: boolean) => Promise<void>>(async () => {});
  const startedRequest = useRef<string | null>(null);
  const waitingGreeting = useRef(false);
  const preparedStory = useRef<Story | null>(null);
  const earlyStory = useRef<Story | null>(null);
  const earlyStarted = useRef(false);
  const finishHandoff = useRef<() => void>(() => {});
  const leave = useRef<(next?: "idle" | "sleep") => void>(() => {});
  const pending = useRef<string | null>(null);
  const lastRestored = useRef<string | null>(null);
  const savedPosition = useRef({ scene: 0, elapsed: 0 });
  const version = useRef(0);
  const live = useRef(true);
  const suppression = useRef(false);
  const pointer = useRef<number | null>(null);
  const completed = useRef(false);
  const playbackOutcome = useRef<"completed" | "stopped">("stopped");
  const gate = useMemo(
    () =>
      createHoldGate(() => {
        setHolding(false);
        suppression.current = true;
        leave.current();
      }),
    [],
  );
  const voice = useLiveVoice({
    startData: async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) throw new Error("Войдите в аккаунт через замочек.");
      return { token: data.session.access_token };
    },
    onEvent: (event) => {
      if (event.type === "app.memory.error")
        setNotice(event.error?.message ?? "Разговор не сохранён.");
      if (event.type === "app.story.preparing") setTransitionMusic(true);
      if (event.type === "app.story.error")
        setNotice(event.error?.message ?? "Не удалось начать сказку.");
      if (event.type === "app.story.preparing.cancelled") setTransitionMusic(false);
      if (
        event.type === "app.speech.handoff.completed" ||
        event.type === "app.speech.handoff.skipped" ||
        event.type === "app.closed"
      )
        finishHandoff.current();
      // The talk ended without anyone asking: it waits to be continued.
      if (
        event.type === "app.closed" &&
        event["interrupted"] === true &&
        modeRef.current === "idle" &&
        !pausedRef.current
      ) {
        pausedRef.current = true;
        setPaused(true);
        setTransitionMusic(false);
      }
      if (
        event.type === "app.story.requested" &&
        typeof event["requestId"] === "string" &&
        request.current !== event["requestId"]
      ) {
        pending.current = event["requestId"];
        request.current = event["requestId"];
        // The mode now owns the continuous music; don't latch it through story pause/end.
        setTransitionMusic(false);
        waitingGreeting.current = event["hasHandoff"] !== false;
        setMode(waitingGreeting.current ? "handoff" : "creating");
        void prepare.current(event["requestId"], waitingGreeting.current);
      }
    },
  });
  const [waitingFor, setWaitingFor] = useState<string | null>(null);
  const thinking = useThinkingSpeech(mode === "creating" && !paused ? waitingFor : null);
  const active = voice.status === "connecting" || voice.status === "connected";
  const soundscape = useStorySoundscape({
    story,
    scene: narration.scene,
    preparing:
      !paused &&
      (transitionMusic ||
        mode === "handoff" ||
        mode === "creating" ||
        (mode === "story" && narration.status === "buffering")),
    playing: !paused && mode === "story" && narration.status === "playing",
    speechLevel:
      mode === "story" ? narration.level : mode === "creating" ? thinking.level : voice.level,
    position: narration.positionRef,
    audio: narration.audioRef,
    spoken: narration.spokenRef,
  });
  const state = paused
    ? "resting"
    : mode === "sleep"
      ? "sleeping"
      : mode === "creating" || (mode === "resume" && !story)
        ? "thinking"
        : mode === "story" || (mode === "resume" && story)
          ? narration.status === "playing"
            ? "speaking"
            : narration.status === "buffering"
              ? "thinking"
              : "resting"
          : voice.status === "connecting"
            ? "thinking"
            : voice.status === "connected"
              ? // Consent was heard: the Sphere is preparing the story, not listening.
                transitionMusic && voice.phase === "listening"
                ? "thinking"
                : voice.phase
              : "resting";
  const waking = mode === "idle" && voice.status === "connecting";
  const error = paused
    ? null
    : (notice ?? narration.error ?? (mode === "idle" || mode === "handoff" ? voice.error : null));
  const snapshot = useRef({ story, scene: narration.scene, elapsed: narration.elapsed });
  snapshot.current = { story, scene: narration.scene, elapsed: narration.elapsed };
  const persistPosition = (finished = false) => {
    const value = snapshot.current;
    if (!value.story || !user) return;
    if (value.story.id.startsWith("early:")) {
      // The opening sounds before the tale is saved: its place is kept on the request.
      if (finished || completed.current) return;
      void saveEarly({
        data: {
          requestId: value.story.id.slice("early:".length),
          elapsed: narration.positionRef?.current.elapsed ?? value.elapsed,
        },
      }).catch(() => {});
      return;
    }
    void save({
      data: {
        storyId: value.story.id,
        scene: value.scene,
        elapsed: narration.positionRef?.current.elapsed ?? value.elapsed,
        finished: finished || completed.current,
        ...(finished || completed.current ? { playbackOutcome: playbackOutcome.current } : {}),
      },
    }).catch(() => {});
  };
  // A tale that becomes ready under the pause screen waits at its first word.
  const tell = (next: Story) => narration.start(next, 0, 0, !pausedRef.current);
  interrupt.current = (cause) => {
    if (pausedRef.current) return;
    const talking = mode === "idle" && active;
    const telling =
      mode === "story" && (narration.status === "playing" || narration.status === "buffering");
    const preparing = mode === "handoff" || mode === "creating";
    if (!talking && !telling && !preparing) return;
    // Without a network only the talk stops: a tale already here goes on sounding.
    if (cause === "offline" && !talking) return;
    pausedRef.current = true;
    setPaused(true);
    gate.cancel();
    setHolding(false);
    pointer.current = null;
    if (telling) {
      narration.pause();
      persistPosition();
    }
    if (talking) {
      setTransitionMusic(false);
      voice.pause();
    }
    // The tale is on its way either way; only the spoken bridge is given up.
    if (mode === "handoff") voice.stop();
    thinking.stop();
    soundscape.stop();
  };
  leave.current = (next = "idle") => {
    pausedRef.current = false;
    setPaused(false);
    completed.current = true;
    version.current++;
    pending.current = null;
    waitingGreeting.current = false;
    preparedStory.current = null;
    earlyStory.current = null;
    earlyStarted.current = false;
    gate.cancel();
    setHolding(false);
    persistPosition(true);
    narration.stop();
    setTransitionMusic(false);
    voice.stop();
    if (next === "sleep") soundscape.finish();
    else soundscape.stop();
    setStory(null);
    setMode(next);
  };
  finishHandoff.current = () => {
    if (!live.current || !waitingGreeting.current) return;
    waitingGreeting.current = false;
    pending.current = null;
    voice.stop();
    const prepared = preparedStory.current;
    if (prepared) {
      preparedStory.current = null;
      setStory(prepared);
      setMode("story");
      tell(prepared);
    } else if (earlyStory.current) {
      earlyStarted.current = true;
      setStory(earlyStory.current);
      setMode("story");
      tell(earlyStory.current);
    } else setMode("creating");
  };
  prepare.current = async (id, keepGreeting = false) => {
    if (!live.current || startedRequest.current === id) return;
    startedRequest.current = id;
    preparedStory.current = null;
    earlyStory.current = null;
    earlyStarted.current = false;
    completed.current = false;
    playbackOutcome.current = "stopped";
    const my = ++version.current;
    setWaitingFor(id);
    if (!keepGreeting) {
      waitingGreeting.current = false;
      pending.current = null;
      voice.stop();
      setMode("creating");
    }
    setNotice(null);
    try {
      const result = await awaitSphereStory(id, restore, (opening) => {
        if (!live.current || my !== version.current || earlyStory.current) return;
        const first: Story = {
          id: `early:${id}`,
          title: opening.title,
          summary: "",
          genre: "",
          mood: "wonder",
          createdAt: new Date().toISOString(),
          scenes: [
            {
              title: opening.sceneTitle,
              text: opening.text,
              art: "forest",
              sfx: "",
              soundCues: [],
            },
          ],
        };
        earlyStory.current = first;
        narration.seedOpening(first, opening.url);
        if (waitingGreeting.current) return;
        void thinking.finish().then(() => {
          if (
            !live.current ||
            my !== version.current ||
            earlyStarted.current ||
            earlyStory.current !== first
          )
            return;
          earlyStarted.current = true;
          setStory(first);
          setMode("story");
          tell(first);
        });
      });
      const cloud = await refresh();
      if (cloud) replaceUniverse(cloud);
      if (!live.current || my !== version.current) {
        if (live.current)
          await save({
            data: {
              storyId: result.storyId,
              scene: 0,
              elapsed: 0,
              finished: true,
              playbackOutcome: "stopped",
            },
          });
        return;
      }
      const created = cloud?.stories.find((entry) => entry.id === result.storyId);
      if (!created)
        throw new Error(
          "Сказка сохранена, но пока не открылась. Её текст есть в чате для родителей.",
        );
      savedPosition.current = { scene: 0, elapsed: 0 };
      // Prepare/download all scenes during thinking, not midway through the story.
      // Remaining durable recordings download while the opening is sounding.
      // A recording that failed is no reason to drop the saved tale: it opens anyway, and
      // the scene that cannot sound brings up the pause screen with its rescue.
      await (earlyStarted.current ? narration.prepare(created, 1) : narration.prepare(created)).catch(
        () => {},
      );
      if (!live.current || my !== version.current) return;
      if (earlyStarted.current && narration.promote(created)) {
        setStory(created);
        earlyStory.current = null;
      } else if (waitingGreeting.current) preparedStory.current = created;
      else if (earlyStarted.current) {
        // The opening is already sounding: the saved tale goes on from the same word of
        // the same recording, never from its beginning.
        earlyStory.current = null;
        setStory(created);
        narration.start(
          created,
          0,
          narration.positionRef?.current.elapsed ?? 0,
          !pausedRef.current,
        );
      } else {
        earlyStory.current = null;
        await thinking.finish();
        if (!live.current || my !== version.current) return;
        setStory(created);
        setMode("story");
        tell(created);
      }
    } catch (problem) {
      if (live.current && my === version.current) {
        setTransitionMusic(false);
        waitingGreeting.current = false;
        pending.current = null;
        voice.stop();
        narration.stop();
        soundscape.stop();
        pausedRef.current = false;
        setPaused(false);
        setMode("idle");
        setNotice(
          problem instanceof Error ? problem.message : "Сказка пока не готова. Попробуйте ещё раз.",
        );
      }
    }
  };
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      version.current++;
      gate.cancel();
    };
  }, [gate]);
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) interrupt.current();
    };
    const gone = () => interrupt.current();
    const offline = () => interrupt.current("offline");
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", gone);
    window.addEventListener("offline", offline);
    const forget = onAudioInterrupted(gone);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", gone);
      window.removeEventListener("offline", offline);
      forget();
    };
  }, []);
  useEffect(() => {
    if (!restored || !user || !ready || lastRestored.current === restored.id) return;
    lastRestored.current = restored.id;
    // The saved request is re-read when the link or the page comes back. A tale this
    // screen is itself preparing or telling is not something to restore: taking it for
    // one sent a sounding tale back to its beginning.
    if (request.current === restored.id) return;
    request.current = restored.id;
    const saved = world.stories.find((entry) => entry.id === restored.story_id);
    if (saved && restored.status === "saved") {
      savedPosition.current = {
        scene: Math.min(restored.scene, saved.scenes.length - 1),
        elapsed: restored.elapsed,
      };
      setStory(saved);
      setMode("resume");
    } else if (restored.status === "running") setMode("creating");
    else if (restored.status === "pending") setMode("resume");
  }, [restored, user, ready, world.stories]);
  useEffect(() => {
    if (mode !== "handoff") return;
    const timer = setTimeout(() => {
      finishHandoff.current();
    }, HANDOFF_SAFETY_MS);
    return () => clearTimeout(timer);
  }, [mode]);
  useEffect(() => {
    if (mode !== "creating" || !restored || restored.status !== "running") return;
    // Only a tale found after a reload is polled for; a live wait delivers its own.
    if (startedRequest.current === restored.id) return;
    let cancelled = false;
    const timer = setInterval(() => {
      void restore()
        .then(async (result) => {
          if (cancelled || !result || result.id !== request.current) return;
          if (result.status === "saved" && result.story_id) {
            const cloud = await refresh();
            if (cancelled) return;
            if (cloud) replaceUniverse(cloud);
            const saved = cloud?.stories.find((entry) => entry.id === result.story_id);
            if (saved) {
              // The place reached in the opening before the reload, if any.
              savedPosition.current = {
                scene: Math.min(result.scene, saved.scenes.length - 1),
                elapsed: result.elapsed,
              };
              setStory(saved);
              setMode("resume");
            }
          } else if (result.status === "error") {
            setMode("idle");
            setNotice(
              "Создание этой сказки не завершилось. Мир сохранён; повторного запуска не было.",
            );
          }
        })
        .catch(() => {});
    }, 4000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [mode, restored, restore, refresh]);
  useEffect(() => {
    if (!story || mode !== "story") return;
    const timer = setInterval(() => persistPosition(), 5000);
    return () => {
      clearInterval(timer);
      persistPosition();
    };
  }, [story, mode]);
  useEffect(() => {
    if (narration.status === "error") {
      pausedRef.current = true;
      setPaused(true);
      persistPosition();
      soundscape.stop();
    }
    if (narration.status === "paused") persistPosition();
    if (narration.status === "ended") {
      playbackOutcome.current = "completed";
      leave.current("sleep");
    }
  }, [narration.status]);
  function cancelHold() {
    gate.cancel();
    setHolding(false);
    pointer.current = null;
  }
  // «Продолжить»: the sound is rebuilt from scratch inside this touch (a phone call can
  // leave the old one in its quiet call route), then the evening goes on from its place.
  function resume() {
    pausedRef.current = false;
    setPaused(false);
    setNotice(null);
    resetAudio();
    soundscape.stop();
    narration.unlock();
    thinking.unlock();
    soundscape.unlock();
    if (mode === "resume") {
      if (story) {
        setMode("story");
        narration.start(story, savedPosition.current.scene, savedPosition.current.elapsed);
      } else if (request.current) void prepare.current(request.current);
    } else if (mode === "story") narration.resume();
    else if (mode === "idle") {
      if (!ready || !user) return;
      voice.start();
    }
  }
  function toggle() {
    if (suppression.current) {
      suppression.current = false;
      return;
    }
    if (mode === "story") {
      soundscape.unlock();
      narration.toggle();
      return;
    }
    if (mode === "resume") {
      soundscape.unlock();
      if (story) {
        setMode("story");
        narration.start(story, savedPosition.current.scene, savedPosition.current.elapsed);
      } else if (request.current) void prepare.current(request.current);
      return;
    }
    if (mode === "creating" || mode === "handoff") {
      leave.current();
      return;
    }
    if (voice.playbackBlocked) {
      voice.resumePlayback();
      return;
    }
    // A second touch while the Sphere is waking up is impatience, not a goodbye.
    if (voice.status === "connecting") return;
    if (active) {
      setTransitionMusic(false);
      voice.stop();
      return;
    }
    if (voice.status === "stopping") return;
    if (!ready || !user) {
      setNotice("Родителю нужно войти через замочек, чтобы Морфей мог запоминать разговоры.");
      return;
    }
    setNotice(null);
    setMode("idle");
    narration.unlock();
    thinking.unlock();
    soundscape.unlock();
    voice.start();
  }
  const navigate = useNavigate();
  const router = useRouter();
  const label =
    mode === "resume"
      ? story
        ? "Продолжить сказку"
        : "Продолжить подготовку сказки"
      : mode === "story"
        ? narration.status === "playing" || narration.status === "buffering"
          ? "Пауза сказки"
          : "Продолжить сказку"
        : SPHERE_LABELS[state];
  return (
    <main className="sphere-screen" data-state={state} data-mode={mode} data-holding={holding}>
      <div className="sphere-content" inert={paused || mode === "resume"}
        aria-hidden={paused || mode === "resume" ? true : undefined}>
      <h1 className="sr-only">Морфей — живой сказочный друг</h1>
      <div className="app-atmosphere" aria-hidden="true" />
      <ClientOnly fallback={placeholder}>
        <Suspense fallback={placeholder}>
          <SphereScene
            state={state}
            storytelling={mode === "story"}
            mood={story?.scenes[narration.scene]?.mood ?? story?.mood ?? "calm"}
            level={
              mode === "story" || mode === "handoff" || mode === "creating"
                ? soundscape.level
                : voice.level
            }
            pulse={soundscape.pulse}
          />
        </Suspense>
      </ClientOnly>
      <Button
        variant="sphere"
        className="sphere-touch"
        aria-label={voice.playbackBlocked && mode === "idle" ? "Включить голос Морфея" : label}
        aria-pressed={mode === "story" ? narration.status === "playing" : active}
        disabled={voice.status === "stopping" && mode === "idle"}
        onClick={toggle}
        onContextMenu={(event) => event.preventDefault()}
        onPointerDown={(event) => {
          if (mode !== "story" || !event.isPrimary || event.button !== 0) return;
          pointer.current = event.pointerId;
          suppression.current = false;
          event.currentTarget.setPointerCapture(event.pointerId);
          setHolding(true);
          gate.start();
        }}
        onPointerMove={(event) => {
          if (pointer.current !== event.pointerId) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          ) {
            suppression.current = true;
            cancelHold();
          }
        }}
        onPointerUp={cancelHold}
        onPointerCancel={() => {
          suppression.current = true;
          cancelHold();
        }}
        onLostPointerCapture={cancelHold}
        onBlur={cancelHold}
        onKeyDown={(event) => {
          if (mode === "story" && [" ", "Enter"].includes(event.key)) {
            event.preventDefault();
            if (!event.repeat) {
              suppression.current = false;
              setHolding(true);
              gate.start();
            }
          }
        }}
        onKeyUp={(event) => {
          if (mode === "story" && [" ", "Enter"].includes(event.key)) {
            event.preventDefault();
            cancelHold();
            toggle();
          }
        }}
      />
      <audio ref={voice.audioRef} autoPlay playsInline className="sr-only" />
      <audio
        ref={narration.audioRef}
        crossOrigin="anonymous"
        playsInline
        preload="auto"
        className="sr-only"
      />
      <ParentLock
        onHoldStart={() => {
          // The two-second hold is enough to have the journal ready before it opens.
          if (ready && user) void router.preloadRoute({ to: "/parent" }).catch(() => undefined);
        }}
        onOpen={() => {
          version.current++;
          pending.current = null;
          waitingGreeting.current = false;
          preparedStory.current = null;
          pausedRef.current = false;
          setPaused(false);
          persistPosition();
          narration.stop();
          setTransitionMusic(false);
          voice.stop();
          soundscape.stop();
          if (ready) void navigate({ to: user ? "/parent" : "/auth" });
        }}
      />
      <div className="sphere-status" aria-hidden="true">
        <AnimatePresence mode="wait">
          <motion.span
            key={mode === "creating" ? "В пути" : waking ? "Просыпаюсь" : state}
            initial={{ opacity: 0, y: reducedMotion ? 0 : 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : -5 }}
            transition={{ duration: reducedMotion ? 0 : 0.5 }}
            className="sphere-status-pill"
          >
            <span className={state !== "resting" && state !== "sleeping" ? "status-wave" : ""}>
              {mode === "creating"
                ? "В пути"
                : waking
                  ? "Просыпаюсь"
                  : state === "speaking"
                    ? "Говорю"
                    : state === "listening"
                      ? "Слушаю"
                      : state === "thinking"
                        ? "Думаю"
                        : state === "sleeping"
                          ? "Сплю"
                          : ""}
            </span>
          </motion.span>
        </AnimatePresence>
      </div>
      <div className="sr-only" role="status" aria-live="polite">
        {(mode === "story" && narration.status === "paused") || (mode === "resume" && story)
          ? "Сказка на паузе"
          : state === "sleeping"
            ? "Морфей спит. Микрофон выключен"
            : state === "listening"
              ? "Морфей слушает"
              : state === "speaking"
                ? "Морфей говорит"
                : state === "thinking"
                  ? "Морфей думает"
                  : "Морфей отдыхает"}
      </div>
      </div>
      <AnimatePresence>
        {(paused || mode === "resume") && (
          <motion.div
            key="pause"
            className="sphere-pause"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sphere-pause-title"
            aria-describedby="sphere-pause-note"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.45 }}
          >
            <h2 id="sphere-pause-title" className="sphere-pause-title">
              Связь приостановлена
            </h2>
            <p id="sphere-pause-note" className="sphere-pause-note">
              {narration.status === "error"
                ? "Озвучка прервалась. Можно один раз попробовать озвучить эту часть снова — это дополнительная платная попытка. Текст сказки сохранён."
                : "Нажмите «Продолжить», чтобы вернуться к вечеру."}
            </p>
            <Button variant="sphere" className="sphere-pause-button" autoFocus onClick={() => {
                if (narration.status !== "error") { resume(); return; }
                pausedRef.current = false;
                setPaused(false);
                resetAudio();
                narration.retry();
              }}>
              {narration.status === "error" ? "Попробовать озвучить снова" : "Продолжить"}
            </Button>
            {story && !story.id.startsWith("early:") && <Button variant="sphere" className="sphere-pause-button" onClick={async () => {
              try {
                await save({ data: { storyId: story.id, scene: mode === "resume" ? savedPosition.current.scene : narration.scene, elapsed: mode === "resume" ? savedPosition.current.elapsed : narration.positionRef.current.elapsed, finished: true, playbackOutcome: "stopped" } });
                leave.current();
              } catch { setNotice("Не удалось завершить сказку. Проверьте связь и попробуйте снова."); }
            }}>Завершить сказку</Button>}
            {notice && <p role="alert" className="sphere-pause-note">{notice}</p>}
          </motion.div>
        )}
      </AnimatePresence>
      {error && (
        <p className="sphere-error" role="alert">
          {error}
        </p>
      )}
      {(voice.playbackBlocked || narration.blocked) && !error && (
        <p className="sphere-error" role="status">
          Коснитесь Морфея, чтобы включить голос.
        </p>
      )}
    </main>
  );
}
