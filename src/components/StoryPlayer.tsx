import { useEffect, useMemo } from "react";
import { Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { buildTimeline } from "@/lib/audio-engine";
import { useStoryNarration } from "@/hooks/use-story-narration";
import type { Story } from "@/lib/types";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function StoryPlayer({ story, onScene }: { story: Story; onScene: (i: number) => void }) {
  const { segments, total } = useMemo(() => buildTimeline(story), [story]);
  const audio = useStoryNarration();
  const start = segments.find((segment) => segment.scene === audio.scene)?.start ?? 0;
  const elapsed = audio.status === "ended" ? total : start + audio.elapsed;
  const playing = audio.status === "playing" || audio.status === "buffering";
  useEffect(() => onScene(audio.scene), [audio.scene, onScene]);
  function toggle() {
    if (audio.status === "idle" || audio.status === "ended") audio.start(story);
    else audio.toggle();
  }
  return (
    <div className="glass rounded-3xl p-4 shadow-card">
      <audio
        ref={audio.audioRef}
        crossOrigin="anonymous"
        playsInline
        preload="auto"
        className="sr-only"
      />
      <div className="flex items-center gap-3">
        <Button
          onClick={toggle}
          aria-label={playing ? "Пауза" : "Слушать"}
          className="bg-gold shadow-gold grid h-14 w-14 shrink-0 place-items-center rounded-full text-primary-foreground transition active:scale-95"
        >
          {playing ? (
            <Pause className="h-6 w-6 fill-current" />
          ) : (
            <Play className="ml-1 h-6 w-6 fill-current" />
          )}
        </Button>
        <div className="min-w-0 flex-1">
          <Slider
            value={[Math.min(total, elapsed)]}
            max={total}
            step={1}
            onValueChange={([value]) => audio.seek(value ?? 0)}
            aria-label="Таймлайн"
            disabled={audio.status === "idle"}
          />
          <div className="mt-2 flex justify-between text-xs text-muted-foreground tabular-nums">
            <span>{fmt(elapsed)}</span>
            <span>{fmt(total)}</span>
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-8">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => audio.seek(elapsed - 15)}
          disabled={audio.status === "idle"}
          aria-label="Назад на 15 секунд"
        >
          <RotateCcw className="h-4 w-4" />
          15с
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => audio.seek(elapsed + 15)}
          disabled={audio.status === "idle"}
          aria-label="Вперёд на 15 секунд"
        >
          15с
          <RotateCw className="h-4 w-4" />
        </Button>
      </div>
      {audio.status === "buffering" && (
        <p className="mt-3 text-center text-xs text-muted-foreground" role="status">
          Голос готовится…
        </p>
      )}
      {audio.error && (
        <p className="mt-3 text-sm text-muted-foreground" role="alert">
          {audio.error}
        </p>
      )}
      {audio.blocked && !audio.error && (
        <p className="mt-3 text-center text-xs text-muted-foreground">
          Нажмите «Слушать», чтобы продолжить.
        </p>
      )}
    </div>
  );
}
