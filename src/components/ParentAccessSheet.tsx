import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { BookOpen, ChevronRight, LogIn, Settings2, WandSparkles } from "lucide-react";
import { useAccount } from "@/components/AccountSession";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useUniverse } from "@/lib/store";
import { createStory } from "@/lib/create-story";
import { generateStory } from "@/lib/story.functions";
import { loadUniverse } from "@/lib/universe.functions";
import { msUntilNextStory, formatCountdown } from "@/lib/cooldown";

export function ParentAccessSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (value: boolean) => void }) {
  const { user, ready } = useAccount();
  const world = useUniverse();
  const generate = useServerFn(generateStory);
  const refresh = useServerFn(loadUniverse);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const running = busy || world.job?.status === "running";

  async function create() {
    const left = msUntilNextStory(world.lastGeneratedAt, Date.now());
    if (left > 0) { setError(`Следующая сказка через ${formatCountdown(left)}`); return; }
    setBusy(true); setError(null);
    try {
      const id = await createStory(generate, refresh);
      onOpenChange(false);
      await navigate({ to: "/story/$id", params: { id } });
    } catch (problem) { setError(problem instanceof Error ? problem.message : "Не удалось создать сказку. Попробуйте ещё раз."); }
    finally { setBusy(false); }
  }

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="sphere-parent-sheet max-w-md">
      <DialogTitle>Для родителей</DialogTitle>
      <DialogDescription className="text-sphere-muted">Моя вселенная</DialogDescription>
      {user ? <div className="mt-3 space-y-1">
        <Button variant="sphere" className="sphere-parent-link" onClick={create} disabled={running}>
          <WandSparkles /><span className="flex-1 text-left">{running ? "Сказка создаётся…" : "Создать сказку"}</span><ChevronRight className="text-sphere-muted" />
        </Button>
        <Button variant="sphere" asChild className="sphere-parent-link"><Link to="/archive"><BookOpen /><span className="flex-1">Мои сказки</span><ChevronRight className="text-sphere-muted" /></Link></Button>
        <Button variant="sphere" asChild className="sphere-parent-link"><Link to="/settings"><Settings2 /><span className="flex-1">Профиль и настройки</span><ChevronRight className="text-sphere-muted" /></Link></Button>
      </div> : <Button variant="sphere" asChild disabled={!ready} className="sphere-parent-primary mt-4"><Link to="/auth"><LogIn />Войти в свою вселенную</Link></Button>}
      {error && <p role="alert" className="text-sm leading-relaxed text-destructive">{error}</p>}
    </DialogContent>
  </Dialog>;
}