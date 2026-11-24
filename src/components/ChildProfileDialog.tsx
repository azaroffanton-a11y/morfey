import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogHeader,
  DialogTrigger,
} from "@/components/ui/dialog";
import { savePreferences } from "@/lib/universe.functions";
import { setState } from "@/lib/store";
import { supabase } from "@/integrations/supabase/client";
import type { ChildProfile } from "@/lib/types";

export function ChildProfileDialog({ child }: { child: ChildProfile }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(child);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = useServerFn(savePreferences);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Укажите имя ребёнка.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const next = { ...form, name: form.name.trim() };
      await save({ data: { child: next } });
      setState((state) => ({ ...state, child: next }));
      await queryClient.invalidateQueries({ queryKey: ["parent-chat"] });
      await queryClient.invalidateQueries({ queryKey: ["universe"] });
      setOpen(false);
      toast.success("Профиль сохранён");
    } catch {
      setError("Не удалось сохранить профиль. Попробуйте ещё раз.");
    } finally {
      setSaving(false);
    }
  }
  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!saving) {
          setOpen(value);
          if (value) {
            setForm(child);
            setError(null);
          }
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="sphere"
          size="icon"
          className="parent-header-button"
          aria-label="Профиль ребёнка"
          title="Профиль ребёнка"
        >
          <UserRound />
        </Button>
      </DialogTrigger>
      <DialogContent className="child-profile-dialog">
        <DialogHeader>
          <DialogTitle>Профиль ребёнка</DialogTitle>
          <DialogDescription className="sr-only">Личные сведения для Сферы</DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void submit(event)} className="child-profile-form">
          <div className="grid grid-cols-[minmax(0,1fr)_90px] gap-3">
            <label>
              Имя
              <Input
                value={form.name}
                maxLength={30}
                required
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label>
              Возраст
              <Input
                type="number"
                min={2}
                max={12}
                required
                value={form.age}
                onChange={(e) => setForm({ ...form, age: Number(e.target.value) })}
              />
            </label>
          </div>
          <label>
            Увлечения
            <Textarea
              rows={2}
              maxLength={300}
              value={form.hobbies}
              placeholder="Например, динозавры, космос, поезда"
              onChange={(e) => setForm({ ...form, hobbies: e.target.value })}
            />
          </label>
          <label>
            Характер
            <Textarea
              rows={2}
              maxLength={300}
              value={form.character}
              placeholder="Например, любознательный, осторожный с незнакомыми"
              onChange={(e) => setForm({ ...form, character: e.target.value })}
            />
          </label>
          <label>
            Любимая вещь
            <Textarea
              rows={2}
              maxLength={300}
              value={form.favorites}
              placeholder="Например, плюшевый заяц, синий фонарик"
              onChange={(e) => setForm({ ...form, favorites: e.target.value })}
            />
          </label>
          <label>
            Мечта · необязательно
            <Textarea
              rows={2}
              maxLength={300}
              value={form.dream ?? ""}
              placeholder="Например, увидеть кита"
              onChange={(e) => setForm({ ...form, dream: e.target.value })}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <Button type="submit" variant="sphere" disabled={saving} className="child-profile-save">
            {saving ? "Сохраняем…" : "Сохранить"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={saving}
            onClick={() => void signOut()}
            className="text-muted-foreground"
          >
            Выйти из аккаунта
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
