import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { BookOpen, MoreHorizontal, Orbit, Settings2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { createStory } from "@/lib/create-story";
import { generateStory } from "@/lib/story.functions";
import { loadUniverse } from "@/lib/universe.functions";
import { useUniverse } from "@/lib/store";
import { formatCountdown, msUntilNextStory } from "@/lib/cooldown";

export function ParentTools({ onError }: { onError: (message: string | null) => void }) {
  const world = useUniverse();
  const generate = useServerFn(generateStory);
  const refresh = useServerFn(loadUniverse);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const running = busy || world.job?.status === "running";
  async function create() {
    const left = msUntilNextStory(world.lastGeneratedAt, Date.now());
    if (left > 0) {
      onError(`Следующая сказка через ${formatCountdown(left)}`);
      return;
    }
    setBusy(true);
    onError(null);
    try {
      const id = await createStory(generate, refresh);
      await navigate({ to: "/story/$id", params: { id } });
    } catch (error) {
      onError(error instanceof Error ? error.message : "Не удалось создать сказку.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="sphere"
          size="icon"
          className="parent-header-button"
          aria-label="Сказки и настройки"
          title="Сказки и настройки"
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="parent-tools-menu">
        <DropdownMenuItem disabled={running} onSelect={() => void create()}>
          <Wand2 />
          {running ? "Сказка создаётся…" : "Создать сказку"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/archive">
            <BookOpen />
            Мои сказки
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/universe">
            <Orbit />
            Вселенная
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/settings">
            <Settings2 />
            Профиль и настройки
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
