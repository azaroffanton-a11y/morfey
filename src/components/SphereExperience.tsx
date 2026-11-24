import { ClientOnly, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";
import background from "@/assets/quiet-night.asset.json";
import { Button } from "@/components/ui/button";
import { ParentLock } from "@/components/ParentLock";
import { useAccount } from "@/components/AccountSession";
import { useLiveVoice } from "@/hooks/use-live-voice";
import { supabase } from "@/integrations/supabase/client";
import { SPHERE_LABELS } from "@/lib/sphere-state";

const SphereScene = lazy(() => import("@/components/SphereScene"));
const placeholder = (
  <div className="sphere-scene sphere-placeholder" aria-hidden="true">
    <div className="sphere-fallback" />
  </div>
);

export function SphereExperience() {
  const { user, ready } = useAccount();
  const [notice, setNotice] = useState<string | null>(null);
  const voice = useLiveVoice({
    startData: async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) throw new Error("Войдите в аккаунт через замочек.");
      return { token: data.session.access_token };
    },
    onEvent: (event) => {
      if (event.type === "app.memory.error")
        setNotice(event.error?.message ?? "Разговор не сохранён.");
    },
  });
  const active = voice.status === "connecting" || voice.status === "connected";
  const state =
    voice.status === "connecting"
      ? "thinking"
      : voice.status === "connected"
        ? voice.phase
        : "resting";
  const error = notice ?? voice.error;
  function toggle() {
    if (voice.playbackBlocked) {
      voice.resumePlayback();
      return;
    }
    if (active) {
      voice.stop();
      return;
    }
    if (voice.status === "stopping") return;
    if (!ready || !user) {
      setNotice("Родителю нужно войти через замочек, чтобы Сфера могла запоминать разговоры.");
      return;
    }
    setNotice(null);
    voice.start();
  }
  const navigate = useNavigate();
  return (
    <main className="sphere-screen" data-state={state}>
      <h1 className="sr-only">Моя вселенная — живая Сфера</h1>
      <img className="sphere-backdrop" src={background.url} alt="" aria-hidden="true" />
      <ClientOnly fallback={placeholder}>
        <Suspense fallback={placeholder}>
          <SphereScene state={state} level={voice.level} />
        </Suspense>
      </ClientOnly>
      <Button
        variant="sphere"
        className="sphere-touch"
        aria-label={voice.playbackBlocked ? "Включить голос Сферы" : SPHERE_LABELS[state]}
        aria-pressed={active}
        disabled={voice.status === "stopping"}
        onClick={toggle}
      />
      <audio ref={voice.audioRef} autoPlay playsInline className="sr-only" />
      <ParentLock
        onOpen={() => {
          voice.stop();
          if (ready) void navigate({ to: user ? "/parent" : "/auth" });
        }}
      />
      <div className="sr-only" role="status" aria-live="polite">
        {state === "listening"
          ? "Сфера слушает"
          : state === "speaking"
            ? "Сфера говорит"
            : state === "thinking"
              ? "Сфера думает"
              : "Сфера отдыхает"}
      </div>
      {error && (
        <p className="sphere-error" role="alert">
          {error}
        </p>
      )}
      {voice.playbackBlocked && !error && (
        <p className="sphere-error" role="status">
          Коснитесь Сферы, чтобы включить голос.
        </p>
      )}
    </main>
  );
}
