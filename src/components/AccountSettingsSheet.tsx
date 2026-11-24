import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Settings, X, LogOut, Trash2, Sparkles, ChevronRight, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
  DrawerDescription,
  DrawerClose,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { useAccount } from "@/components/AccountSession";
import { supabase } from "@/integrations/supabase/client";
import { clearAccountData } from "@/lib/knowledge.functions";
import { markLegacyImported } from "@/lib/store";
export function AccountSettingsSheet() {
  const { user } = useAccount();
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<"history" | "world" | "account" | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const query = useQueryClient();
  const navigate = useNavigate();
  const clear = useServerFn(clearAccountData);
  async function signOut() {
    await query.cancelQueries();
    query.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }
  async function remove() {
    if (!scope || confirmation !== "Удалить") return;
    setBusy(true);
    setError("");
    try {
      if (user) markLegacyImported(user.id);
      await clear({ data: { scope, confirmation: "Удалить" } });
      if (scope === "account") {
        await signOut();
        return;
      }
      await Promise.all([
        query.invalidateQueries({ queryKey: ["parent-chat"] }),
        query.invalidateQueries({ queryKey: ["universe"] }),
        query.invalidateQueries({ queryKey: ["sphere-story"] }),
      ]);
      setScope(null);
      setConfirmation("");
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось завершить удаление.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Drawer
      open={open}
      onOpenChange={(v) => {
        if (!busy) {
          setOpen(v);
          setScope(null);
          setError("");
          setConfirmation("");
        }
      }}
      shouldScaleBackground={false}
    >
      <DrawerTrigger asChild>
        <Button
          variant="sphere"
          size="icon"
          className="parent-header-button"
          aria-label="Настройки аккаунта"
          title="Настройки аккаунта"
        >
          <Settings />
        </Button>
      </DrawerTrigger>
      <DrawerContent className="app-sheet settings-sheet">
        <div className="sheet-top">
          <DrawerTitle>Настройки</DrawerTitle>
          <DrawerClose asChild>
            <Button variant="ghost" size="icon" aria-label="Закрыть настройки">
              <X />
            </Button>
          </DrawerClose>
        </div>
        <DrawerDescription className="sr-only">Ваш аккаунт и данные</DrawerDescription>
        <div className="settings-content">
          <div className="account-email">
            <Mail size={20} />
            <div>
              <span>Аккаунт</span>
              <p>{user?.email}</p>
            </div>
          </div>
          <div className="settings-section">
            <Button variant="ghost" className="settings-row" onClick={() => setScope("history")}>
              <Trash2 size={19} />
              <span>Очистить переписку</span>
              <ChevronRight size={17} />
            </Button>
            <Button variant="ghost" className="settings-row" onClick={() => setScope("world")}>
              <Sparkles size={19} />
              <span>Начать Вселенную заново</span>
              <ChevronRight size={17} />
            </Button>
            <Button variant="ghost" className="settings-row" onClick={() => void signOut()}>
              <LogOut size={19} />
              <span>Выйти из аккаунта</span>
              <ChevronRight size={17} />
            </Button>
          </div>
          <Button variant="ghost" className="delete-account" onClick={() => setScope("account")}>
            Удалить аккаунт
          </Button>
          {scope && (
            <form
              className="settings-confirm"
              onSubmit={(e) => {
                e.preventDefault();
                void remove();
              }}
            >
              <h3>
                {scope === "account"
                  ? "Удалить аккаунт навсегда?"
                  : scope === "world"
                    ? "Начать заново?"
                    : "Очистить переписку?"}
              </h3>
              <p>
                {scope === "account"
                  ? "Все разговоры, сказки, записи и память будут удалены без возможности восстановления."
                  : scope === "world"
                    ? "Сказки, записи и сказочная память будут удалены. Факты и интересы ребёнка останутся."
                    : "Голосовые разговоры и переписка родителя будут удалены. Сказки и сохранённые теги останутся."}
              </p>
              <Input
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                placeholder="Введите «Удалить»"
                aria-label="Подтверждение удаления"
                autoComplete="off"
              />
              <div className="tag-editor-actions">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setScope(null)}
                >
                  Отмена
                </Button>
                <Button
                  variant="destructive"
                  type="submit"
                  disabled={busy || confirmation !== "Удалить"}
                >
                  {busy ? "Удаляю…" : "Удалить"}
                </Button>
              </div>
              {error && (
                <p role="alert" className="form-error">
                  {error}
                </p>
              )}
            </form>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
