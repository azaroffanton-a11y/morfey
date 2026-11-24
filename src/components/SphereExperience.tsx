import { ClientOnly, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import background from "@/assets/quiet-night.asset.json";
import { Button } from "@/components/ui/button";
import { ParentLock } from "@/components/ParentLock";
import { useAccount } from "@/components/AccountSession";
import { useSphereAudio } from "@/hooks/use-sphere-audio";
import { SPHERE_LABELS } from "@/lib/sphere-state";

const SphereScene = lazy(() => import("@/components/SphereScene"));
const placeholder = (
  <div className="sphere-scene sphere-placeholder" aria-hidden="true">
    <div className="sphere-fallback" />
  </div>
);

export function SphereExperience() {
  const { state, error, level, toggle, stop } = useSphereAudio();
  const { user, ready } = useAccount();
  const navigate = useNavigate();
  return (
    <main className="sphere-screen" data-state={state}>
      <h1 className="sr-only">Моя вселенная — живая Сфера</h1>
      <img className="sphere-backdrop" src={background.url} alt="" aria-hidden="true" />
      <ClientOnly fallback={placeholder}>
        <Suspense fallback={placeholder}>
          <SphereScene state={state} level={level} />
        </Suspense>
      </ClientOnly>
      <Button
        variant="sphere"
        className="sphere-touch"
        aria-label={SPHERE_LABELS[state]}
        aria-pressed={state !== "resting"}
        onClick={() => void toggle()}
      />
      <ParentLock
        onOpen={() => {
          stop();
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
    </main>
  );
}
