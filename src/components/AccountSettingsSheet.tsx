import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import {
  Settings,
  X,
  LogOut,
  Trash2,
  Sparkles,
  ChevronRight,
  Mail,
  UserRound,
  Cake,
  Check,
  Minus,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccount } from "@/components/AccountSession";
import { supabase } from "@/integrations/supabase/client";
import { clearAccountData, saveKnowledge } from "@/lib/knowledge.functions";
import { markLegacyImported } from "@/lib/store";
import { ageLabel } from "@/lib/knowledge";
import { identityChange, type IdentityField } from "@/lib/profile-settings";
import type { UniverseState } from "@/lib/types";

export function AccountSettingsSheet({ world }: { world: UniverseState }) {
  const { user } = useAccount();
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<"history" | "world" | "account" | null>(null);
  const [editing, setEditing] = useState<IdentityField | null>(null);
  const [text, setText] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const query = useQueryClient();
  const navigate = useNavigate();
  const clear = useServerFn(clearAccountData);
  const save = useServerFn(saveKnowledge);
  const reduced = useReducedMotion();
  const spring = reduced
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 360, damping: 38, mass: 0.9 };
  function closeLayer() {
    if (busy) return;
    setScope(null);
    setEditing(null);
    setError("");
    setConfirmation("");
  }
  function edit(field: IdentityField) {
    setEditing(field);
    setText(field === "name" ? world.child.name : String(world.child.age));
    setError("");
  }
  async function refresh() {
    await Promise.all([
      query.invalidateQueries({ queryKey: ["parent-chat"] }),
      query.invalidateQueries({ queryKey: ["universe"] }),
      query.invalidateQueries({ queryKey: ["sphere-story"] }),
    ]);
  }
  async function persist() {
    if (!editing || busy) return;
    let change;
    try {
      change = identityChange(editing, text);
    } catch {
      setError(
        editing === "name"
          ? "Введите имя — от 1 до 30 символов."
          : "Возраст — от 2 до 12 полных лет.",
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      await save({ data: change });
      await refresh();
      setEditing(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось сохранить профиль.");
    } finally {
      setBusy(false);
    }
  }
  async function signOut() {
    setBusy(true);
    setError("");
    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      await query.cancelQueries();
      query.clear();
      await navigate({ to: "/auth", replace: true });
    } catch {
      setError("Не удалось выйти. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!scope || confirmation !== "Удалить" || busy) return;
    setBusy(true);
    setError("");
    try {
      if (user) markLegacyImported(user.id);
      await clear({ data: { scope, confirmation: "Удалить" } });
      if (scope === "account") {
        await signOut();
        return;
      }
      await refresh();
      setScope(null);
      setConfirmation("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось завершить удаление.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!busy) {
          setOpen(value);
          closeLayer();
        }
      }}
    >
      <Dialog.Trigger asChild>
        <Button
          variant="sphere"
          size="icon"
          className="parent-header-button"
          aria-label="Настройки аккаунта"
          title="Настройки аккаунта"
        >
          <Settings />
        </Button>
      </Dialog.Trigger>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Content
              forceMount
              asChild
              aria-describedby={undefined}
              onEscapeKeyDown={(event) => {
                if (busy || editing || scope) {
                  event.preventDefault();
                  closeLayer();
                }
              }}
            >
              <motion.div
                className="memory-screen settings-screen"
                initial={{ opacity: 0, y: reduced ? 0 : 28 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: reduced ? 0 : 28 }}
                transition={spring}
              >
                <header className="parent-header">
                  <span aria-hidden="true" />
                  <Dialog.Title className="parent-header-date">Настройки</Dialog.Title>
                  <div className="parent-header-right">
                    <Dialog.Close asChild>
                      <Button
                        variant="sphere"
                        size="icon"
                        className="parent-header-button"
                        disabled={busy}
                        aria-label="Закрыть настройки"
                        title="Закрыть настройки"
                      >
                        <X />
                      </Button>
                    </Dialog.Close>
                  </div>
                </header>
                <div
                  className="settings-scroll edge-fade no-scrollbar"
                  inert={editing !== null || scope !== null}
                >
                  <section className="settings-section">
                    <h2 className="journal-section-title">Ребёнок</h2>
                    <p className="journal-section-note">
                      Имя и возраст помогают Сфере обращаться к ребёнку и выбирать понятные ему
                      сказки.
                    </p>
                    <div className="settings-rows">
                      <Button
                        variant="sphere"
                        className="settings-row"
                        disabled={busy}
                        onClick={() => edit("name")}
                        aria-label="Изменить имя ребёнка"
                      >
                        <UserRound />
                        <span>
                          <small>Имя</small>
                          {world.child.name}
                        </span>
                        <ChevronRight />
                      </Button>
                      <Button
                        variant="sphere"
                        className="settings-row"
                        disabled={busy}
                        onClick={() => edit("age")}
                        aria-label="Изменить возраст ребёнка"
                      >
                        <Cake />
                        <span>
                          <small>Возраст</small>
                          {ageLabel(world.child.age)}
                        </span>
                        <ChevronRight />
                      </Button>
                    </div>
                  </section>
                  <section className="settings-section">
                    <h2 className="journal-section-title">Аккаунт</h2>
                    <p className="journal-section-note">
                      Ваши разговоры, сказки и память доступны после входа в этот аккаунт.
                    </p>
                    <div className="account-email">
                      <Mail />
                      <p>{user?.email}</p>
                    </div>
                    <Button
                      variant="sphere"
                      className="settings-row"
                      disabled={busy}
                      onClick={() => void signOut()}
                    >
                      <LogOut />
                      <span>Выйти из аккаунта</span>
                      <ChevronRight />
                    </Button>
                  </section>
                  <section className="settings-section">
                    <h2 className="journal-section-title">Данные</h2>
                    <p className="journal-section-note">
                      Удаление нельзя отменить. Перед очисткой попросим подтверждение.
                    </p>
                    <div className="settings-rows">
                      <Button
                        variant="sphere"
                        className="settings-row"
                        disabled={busy}
                        onClick={() => setScope("history")}
                      >
                        <Trash2 />
                        <span>Очистить переписку</span>
                        <ChevronRight />
                      </Button>
                      <Button
                        variant="sphere"
                        className="settings-row"
                        disabled={busy}
                        onClick={() => setScope("world")}
                      >
                        <Sparkles />
                        <span>Удалить все сказки</span>
                        <ChevronRight />
                      </Button>
                      <Button
                        variant="sphere"
                        className="settings-row settings-danger"
                        disabled={busy}
                        onClick={() => setScope("account")}
                      >
                        <Trash2 />
                        <span>Удалить аккаунт</span>
                        <ChevronRight />
                      </Button>
                    </div>
                  </section>
                  {error && !editing && !scope && (
                    <p role="alert" className="form-error">
                      {error}
                    </p>
                  )}
                </div>
                <AnimatePresence>
                  {(editing || scope) && (
                    <motion.div
                      className="memory-edit settings-edit"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: reduced ? 0 : 0.22 }}
                      onClick={(event) => {
                        if (event.target === event.currentTarget) closeLayer();
                      }}
                    >
                      <form
                        className="memory-edit-form"
                        onSubmit={(event) => {
                          event.preventDefault();
                          if (editing) void persist();
                          else void remove();
                        }}
                      >
                        <h2 className="journal-section-title">
                          {editing
                            ? editing === "name"
                              ? "Имя ребёнка"
                              : "Возраст ребёнка"
                            : scope === "account"
                              ? "Удалить аккаунт?"
                              : scope === "world"
                                ? "Удалить все сказки?"
                                : "Очистить переписку?"}
                        </h2>
                        <p className="journal-section-note">
                          {editing
                            ? editing === "name"
                              ? "Так Сфера будет обращаться к ребёнку."
                              : "От 2 до 12 полных лет."
                            : scope === "account"
                              ? "Все разговоры, сказки, записи и память будут удалены без возможности восстановления."
                              : scope === "world"
                                ? "Все сказки и их озвучка будут удалены. Факты и интересы ребёнка останутся."
                                : "Голосовые разговоры и переписка родителя будут удалены. Сказки и сохранённые теги останутся."}
                        </p>
                        <div className="memory-edit-field">
                          <Input
                            autoFocus
                            className="settings-input"
                            aria-label={
                              editing
                                ? editing === "name"
                                  ? "Имя ребёнка"
                                  : "Возраст ребёнка"
                                : "Подтверждение удаления"
                            }
                            type={editing === "age" ? "number" : "text"}
                            min={editing === "age" ? 2 : undefined}
                            max={editing === "age" ? 12 : undefined}
                            step={editing === "age" ? 1 : undefined}
                            maxLength={editing === "name" ? 30 : undefined}
                            value={editing ? text : confirmation}
                            placeholder={editing ? undefined : "Введите «Удалить»"}
                            autoComplete="off"
                            disabled={busy}
                            onChange={(event) => {
                              if (editing) setText(event.target.value);
                              else setConfirmation(event.target.value);
                              setError("");
                            }}
                          />
                          {editing && (
                            <Button
                              type="submit"
                              variant="sphere"
                              size="icon"
                              className="parent-submit"
                              aria-label="Сохранить"
                              title="Сохранить"
                              disabled={busy || !text.trim()}
                            >
                              <Check />
                            </Button>
                          )}
                        </div>
                        <div className="memory-edit-actions settings-edit-actions">
                          {editing === "age" && (
                            <>
                              <Button
                                type="button"
                                variant="sphere"
                                size="icon"
                                title="Уменьшить возраст"
                                aria-label="Уменьшить возраст"
                                disabled={busy || Number(text) <= 2}
                                onClick={() => setText(String(Math.max(2, Number(text) - 1)))}
                              >
                                <Minus />
                              </Button>
                              <Button
                                type="button"
                                variant="sphere"
                                size="icon"
                                title="Увеличить возраст"
                                aria-label="Увеличить возраст"
                                disabled={busy || Number(text) >= 12}
                                onClick={() => setText(String(Math.min(12, Number(text) + 1)))}
                              >
                                <Plus />
                              </Button>
                            </>
                          )}
                          <Button
                            type="button"
                            variant="sphere"
                            disabled={busy}
                            onClick={closeLayer}
                          >
                            Отмена
                          </Button>
                          {!editing && (
                            <Button
                              type="submit"
                              variant="sphere"
                              className="settings-danger"
                              disabled={busy || confirmation !== "Удалить"}
                            >
                              <Trash2 />
                              {busy ? "Удаляю…" : "Удалить"}
                            </Button>
                          )}
                        </div>
                        {error && (
                          <p role="alert" className="form-error">
                            {error}
                          </p>
                        )}
                      </form>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
