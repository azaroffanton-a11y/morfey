import { useEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { UserRound, Trash2, Check, X, House, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { memoryTags, type KnowledgeTag } from "@/lib/knowledge";
import { saveKnowledge } from "@/lib/knowledge.functions";
import type { UniverseState } from "@/lib/types";

type Category = KnowledgeTag["category"];
const tabs = [
  {
    id: "fact",
    label: "Факты",
    icon: House,
    note: "Семья, питомцы, вещи и окружение ребёнка — чтобы сказки не спорили с его жизнью. Сфера запоминает их в беседе, или добавьте сами в чате.",
    empty: "Пока нет фактов.",
  },
  {
    id: "interest",
    label: "Интересы",
    icon: Heart,
    note: "Любимые темы и занятия — из них вырастают сюжеты сказок. Сфера узнаёт их в беседе, или добавьте сами в чате.",
    empty: "Пока нет интересов.",
  },
] as const;

/** One line of tag text; marks itself when the text does not fit, so only then it fades out. */
function TagLabel({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [clipped, setClipped] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setClipped(el.scrollWidth > el.clientWidth + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text]);
  return (
    <span ref={ref} className="memory-tag-label" data-clipped={clipped ? "" : undefined}>
      {text}
    </span>
  );
}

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
  const section = tabs.find((t) => t.id === tab) ?? tabs[0];
  const spring = reduced
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 360, damping: 38, mass: 0.9 };
  const origin = useRef<HTMLElement | null>(null);
  const changed = editing !== null && Boolean(text.trim()) && text.trim() !== editing.text;
  function edit(tag: KnowledgeTag, from: HTMLElement) {
    origin.current = from;
    setEditing(tag);
    setText(tag.text);
    setError("");
  }
  function closeEditor() {
    if (busy) return;
    setEditing(null);
    setError("");
    origin.current?.focus();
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
            <Dialog.Content
              forceMount
              asChild
              aria-describedby={undefined}
              onEscapeKeyDown={(event) => {
                if (!editing) return;
                event.preventDefault();
                closeEditor();
              }}
            >
              <motion.div
                className="memory-screen"
                initial={{ opacity: 0, y: reduced ? 0 : 28 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: reduced ? 0 : 28 }}
                transition={spring}
              >
                <header className="parent-header">
                  <span aria-hidden="true" />
                  <Dialog.Title className="sr-only">Факты и интересы</Dialog.Title>
                  <div className="memory-toggle" role="tablist" aria-label="Факты и интересы">
                    <motion.span
                      aria-hidden="true"
                      className="memory-toggle-thumb"
                      initial={false}
                      animate={{ x: tab === "fact" ? 0 : 46 }}
                      transition={spring}
                    />
                    {tabs.map((t) => (
                      <Button
                        key={t.id}
                        variant="sphere"
                        size="icon"
                        role="tab"
                        aria-selected={tab === t.id}
                        aria-controls={`memory-${t.id}`}
                        aria-label={t.label}
                        title={t.label}
                        className="memory-toggle-option"
                        onClick={() => {
                          if (tab !== t.id) navigator.vibrate?.(10);
                          setTab(t.id);
                        }}
                      >
                        <t.icon />
                      </Button>
                    ))}
                  </div>
                  <div className="parent-header-right">
                    <Dialog.Close asChild>
                      <Button
                        variant="sphere"
                        size="icon"
                        className="parent-header-button"
                        aria-label="Закрыть"
                        title="Закрыть"
                      >
                        <X />
                      </Button>
                    </Dialog.Close>
                  </div>
                </header>
                <div
                  className="memory-scroll edge-fade no-scrollbar"
                  role="tabpanel"
                  id={`memory-${tab}`}
                  aria-label={tab === "fact" ? "Факты" : "Интересы"}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={tab}
                      className="memory-section"
                      initial={{ opacity: 0, y: reduced ? 0 : 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: reduced ? 0 : -8 }}
                      transition={{ duration: reduced ? 0 : 0.2 }}
                    >
                      <h2 className="journal-section-title">{section.label}</h2>
                      <p className="journal-section-note">{section.note}</p>
                      <div className="memory-cloud">
                        {tags.map((tag, i) => (
                          <motion.div
                            key={tag.key}
                            layout={!reduced}
                            initial={{ opacity: 0, scale: reduced ? 1 : 0.92, y: reduced ? 0 : 8 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            transition={{
                              ...spring,
                              delay: reduced ? 0 : Math.min(i * 0.025, 0.3),
                            }}
                          >
                            <Button
                              variant="sphere"
                              className={`memory-tag memory-tag-${tab}`}
                              title={tag.text}
                              onClick={(event) => edit(tag, event.currentTarget)}
                            >
                              <TagLabel text={tag.text} />
                            </Button>
                          </motion.div>
                        ))}
                      </div>
                      {tags.length === 0 && <p className="memory-empty">{section.empty}</p>}
                    </motion.div>
                  </AnimatePresence>
                </div>
                <AnimatePresence>
                  {editing && (
                    <motion.div
                      className="memory-edit"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: reduced ? 0 : 0.22, ease: "easeOut" }}
                      onClick={(event) => {
                        if (event.target === event.currentTarget) closeEditor();
                      }}
                    >
                      <form
                        className="memory-edit-form"
                        onSubmit={(event) => {
                          event.preventDefault();
                          if (changed) void persist();
                          else closeEditor();
                        }}
                      >
                        <div className="memory-edit-field">
                          <textarea
                            aria-label={tab === "fact" ? "Текст факта" : "Текст интереса"}
                            value={text}
                            maxLength={300}
                            rows={1}
                            autoFocus
                            onFocus={(event) => {
                              const end = event.currentTarget.value.length;
                              event.currentTarget.setSelectionRange(end, end);
                            }}
                            onChange={(event) => setText(event.target.value)}
                            onKeyDown={(event) => {
                              if (event.key !== "Enter" || event.shiftKey) return;
                              event.preventDefault();
                              event.currentTarget.form?.requestSubmit();
                            }}
                          />
                          <Button
                            type="submit"
                            variant="sphere"
                            size="icon"
                            disabled={busy || !text.trim()}
                            className="parent-submit"
                            aria-label="Сохранить"
                            title="Сохранить"
                          >
                            <Check />
                          </Button>
                        </div>
                        {error && (
                          <p role="alert" className="form-error">
                            {error}
                          </p>
                        )}
                        <div className="memory-edit-actions">
                          <Button
                            type="button"
                            variant="sphere"
                            size="icon"
                            disabled={busy}
                            className="memory-edit-delete"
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
                            className="memory-edit-move"
                            onClick={() =>
                              void persist({ category: tab === "fact" ? "interest" : "fact" })
                            }
                          >
                            {tab === "fact" ? "В интересы" : "В факты"}
                          </Button>
                        </div>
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
