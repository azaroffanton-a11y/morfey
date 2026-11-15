import { useEffect, useMemo, useRef, useState } from "react";
import { Moon, Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { AudioDirector, buildTimeline, speak } from "@/lib/audio-engine";
import type { Story } from "@/lib/types";
import { cn } from "@/lib/utils";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const SLEEP = [0, 10, 20, 30];

export function StoryPlayer({ story, onScene }: { story: Story; onScene: (i: number) => void }) {
  const { segments, total } = useMemo(() => buildTimeline(story), [story]);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [sleepIdx, setSleepIdx] = useState(0);
  const [sleepAt, setSleepAt] = useState<number | null>(null);
  const director = useRef(new AudioDirector());
  const token = useRef(0);
  const seg = useRef({ i: 0, startedAt: 0 });
  const lastScene = useRef(-1);

  const stopAll = () => {
    token.current++;
    if (typeof window !== "undefined" && "speechSynthesis" in window) speechSynthesis.cancel();
  };

  function playFrom(i: number) {
    stopAll();
    if (i >= segments.length) { setPlaying(false); director.current.stop(); setElapsed(total); return; }
    const my = token.current;
    const s = segments[i]!;
    seg.current = { i, startedAt: Date.now() };
    if (s.scene !== lastScene.current) {
      lastScene.current = s.scene;
      onScene(s.scene);
      director.current.sfx(story.scenes[s.scene]?.sfx ?? "chime");
    }
    const fade = total - s.start < 60 ? Math.max(0.2, (total - s.start) / 60) : 1;
    director.current.duck(true, fade);
    speak(s.text, {
      onEnd: () => {
        if (my !== token.current) return;
        director.current.duck(false, fade);
        const next = segments[i + 1];
        const gap = next && next.scene !== s.scene ? 1500 : 250;
        setTimeout(() => { if (my === token.current) playFrom(i + 1); }, gap);
      },
    });
  }

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      const s = segments[seg.current.i];
      if (!s) return;
      setElapsed(Math.min(s.start + s.dur, s.start + (Date.now() - seg.current.startedAt) / 1000));
      if (sleepAt && Date.now() >= sleepAt) { toggle(); setSleepAt(null); setSleepIdx(0); }
    }, 250);
    return () => clearInterval(t);
  });

  useEffect(() => () => { stopAll(); director.current.stop(); }, []);

  function indexAt(t: number) {
    const i = segments.findIndex((s) => s.start + s.dur > t);
    return i < 0 ? segments.length - 1 : i;
  }
  function toggle() {
    if (playing) { stopAll(); setPlaying(false); director.current.stop(); return; }
    director.current.startMusic(story.mood);
    setPlaying(true);
    playFrom(elapsed >= total - 0.5 ? 0 : indexAt(elapsed));
  }
  function seek(t: number) {
    const clamped = Math.max(0, Math.min(total - 0.1, t));
    const i = indexAt(clamped);
    const s = segments[i]!;
    setElapsed(s.start);
    if (playing) playFrom(i);
    else { lastScene.current = s.scene; onScene(s.scene); }
  }
  function cycleSleep() {
    const n = (sleepIdx + 1) % SLEEP.length;
    setSleepIdx(n);
    const m = SLEEP[n] ?? 0;
    setSleepAt(m ? Date.now() + m * 60_000 : null);
  }

  return (
    <div className="glass rounded-3xl p-4 shadow-card">
      <div className="flex items-center gap-3">
        <button onClick={toggle} aria-label={playing ? "Пауза" : "Слушать"} className="bg-gold shadow-gold grid h-14 w-14 shrink-0 place-items-center rounded-full text-primary-foreground transition active:scale-95">
          {playing ? <Pause className="h-6 w-6 fill-current" /> : <Play className="ml-1 h-6 w-6 fill-current" />}
        </button>
        <div className="flex-1">
          <Slider value={[elapsed]} max={total} step={1} onValueChange={([v]) => seek(v ?? 0)} aria-label="Таймлайн" />
          <div className="mt-2 flex justify-between text-xs text-muted-foreground tabular-nums"><span>{fmt(elapsed)}</span><span>{fmt(total)}</span></div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <button onClick={() => seek(elapsed - 15)} className="flex items-center gap-1 rounded-full px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground"><RotateCcw className="h-4 w-4" />15с</button>
        <button onClick={cycleSleep} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold", sleepIdx ? "bg-primary/15 text-primary" : "text-muted-foreground")}>
          <Moon className="h-4 w-4" />{sleepIdx ? `Сон через ${SLEEP[sleepIdx]} мин` : "Таймер сна"}
        </button>
        <button onClick={() => seek(elapsed + 15)} className="flex items-center gap-1 rounded-full px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground">15с<RotateCw className="h-4 w-4" /></button>
      </div>
    </div>
  );
}
