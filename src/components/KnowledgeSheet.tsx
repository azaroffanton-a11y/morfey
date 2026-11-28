import { useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { UserRound, Trash2, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { memoryTags, type KnowledgeTag } from "@/lib/knowledge";
import { saveKnowledge } from "@/lib/knowledge.functions";
import type { UniverseState } from "@/lib/types";

type Category = KnowledgeTag["category"];
const tabs = [
  { id: "fact", label: "Факты" },
  { id: "interest", label: "Интересы" },
] as const;

export function KnowledgeSheet({ world }: { world: UniverseState }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Category>("fact");
  const [editing, setEditing] = useState<KnowledgeTag | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const query = useQueryClient();
  const save = useServerFn(saveKnowledge);
  const reduced = useReducedMotion();
  const tags = useMemo(() => memoryTags(world, tab), [world, tab]);
  const spring = reduced
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 360, damping: 38, mass: 0.9 };
  function edit(tag: KnowledgeTag) {
    setEditing(tag);
    setText(tag.text);
    setError("");
  }
  async function persist(change: { deleted?: boolean; category?: Category } = {}) {
    if (!editing || !text.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      await save({
        data: {
          key: editing.key,
          category: change.category ?? editing.category,
          text: text.trim(),
          deleted: change.deleted ?? false,
        },
      });
      await Promise.all([
        query.invalidateQueries({ queryKey: ["parent-chat"] }),
        query.invalidateQueries({ queryKey: ["universe"] }),
      ]);
      setEditing(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось сохранить.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (busy) return;
        setOpen(value);
        setEditing(null);
        setError("");
      }}
    >
      <Dialog.Trigger asChild>
        <Button
          variant="sphere"
          size="default"
          className="parent-header-button profile-trigger"
          aria-label="Факты и интересы"
          title="Факты и интересы"
        >
          <UserRound />
          <span>{world.child.name.trim() || "Ребёнок"}</span>
        </Button>
      </Dialog.Trigger>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Content forceMount asChild aria-describedby={undefined}>
              <motion.div
                className="memory-screen"
                initial={{ opacity: 0, y: reduced ? 0 : 28 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: reduced ? 0 : 28 }}
                transition={spring}
              >
                <header className="parent-header">
                  <span aria-hidden="true" />
                  <Dialog.Title className="parent-header-date">Память</Dialog.Title>
                  <div className="parent-header-right">
                    <Dialog.Close asChild>
                      <Button
                        variant="sphere"
                        size="icon"
                        className="parent-header-button"
                        aria-label="Закрыть память"
                        title="Закрыть"
                      >
                        <X />
                      </Button>
                    </Dialog.Close>
                  </div>
                </header>
                <div className="memory-tabs" role="tablist" aria-label="Память">
                  {tabs.map((t) => (
                    <Button
                      key={t.id}
                      variant="sphere"
                      role="tab"
                      aria-selected={tab === t.id}
                      aria-controls={`memory-${t.id}`}
                      className="memory-tab"
                      onClick={() => {
                        setTab(t.id);
                        setEditing(null);
                      }}
                    >
                      {tab === t.id && (
                        <motion.span
                          layoutId="memory-tab"
                          className="memory-tab-active"
                          transition={spring}
                        />
                      )}
                      {t.label}
                    </Button>
                  ))}
                </div>
                <div
                  className="memory-scroll edge-fade no-scrollbar"
                  role="tabpanel"
                  id={`memory-${tab}`}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={tab}
                      className="memory-cloud"
                      initial={{ opacity: 0, y: reduced ? 0 : 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: reduced ? 0 : -8 }}
                      transition={{ duration: reduced ? 0 : 0.2 }}
                    >
                      {tags.map((tag, i) => (
                        <motion.div
                          key={tag.key}
                          layout={!reduced}
                          initial={{ opacity: 0, scale: reduced ? 1 : 0.92, y: reduced ? 0 : 8 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          transition={{ ...spring, delay: reduced ? 0 : Math.min(i * 0.025, 0.3) }}
                        >
                          <Popover
                            open={editing?.key === tag.key}
                            onOpenChange={(value) => {
                              if (busy) return;
                              if (value) edit(tag);
                              else setEditing(null);
                            }}
                          >
                            <PopoverTrigger asChild>
                              <Button variant="sphere" className={`memory-tag memory-tag-${tab}`}>
                                {tag.text}
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent
                              className="memory-editor"
                              side="bottom"
                              sideOffset={8}
                              collisionPadding={16}
                            >
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  void persist();
                                }}
                              >
                                <Input
                                  aria-label={tab === "fact" ? "Текст факта" : "Текст интереса"}
                                  value={text}
                                  maxLength={300}
                                  autoFocus
                                  onChange={(e) => setText(e.target.value)}
                                />
                                {error && (
                                  <p role="alert" className="form-error">
                                    {error}
                                  </p>
                                )}
                                <div className="memory-editor-actions">
                                  <Button
                                    type="button"
                                    variant="sphere"
                                    size="icon"
                                    disabled={busy}
                                    className="memory-editor-delete"
                                    aria-label="Удалить"
                                    title="Удалить"
                                    onClick={() => void persist({ deleted: true })}
                                  >
                                    <Trash2 />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="sphere"
                                    disabled={busy || !text.trim()}
                                    className="memory-editor-move"
                                    onClick={() =>
                                      void persist({
                                        category: tab === "fact" ? "interest" : "fact",
                                      })
                                    }
                                  >
                                    {tab === "fact" ? "В интересы" : "В факты"}
                                  </Button>
                                  <Button
                                    type="submit"
                                    variant="sphere"
                                    size="icon"
                                    disabled={busy || !text.trim()}
                                    className="memory-editor-save"
                                    aria-label="Сохранить"
                                    title="Сохранить"
                                  >
                                    <Check />
                                  </Button>
                                </div>
                              </form>
                            </PopoverContent>
                          </Popover>
                        </motion.div>
                      ))}
                      {tags.length === 0 && (
                        <p className="memory-empty">
                          {tab === "fact"
                            ? "Пока нет фактов. Напишите в журнале «Добавить факт: …» — о семье, питомцах и вещах ребёнка, чтобы сказки не спорили с его жизнью."
                            : "Пока нет интересов. Напишите в журнале «Добавить интерес: …» — из увлечений вырастают темы сказок."}
                        </p>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
