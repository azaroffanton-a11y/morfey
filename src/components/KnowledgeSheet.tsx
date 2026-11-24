import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { UserRound, Plus, Trash2, Check, X, Sparkles, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
  DrawerDescription,
  DrawerTrigger,
  DrawerClose,
} from "@/components/ui/drawer";
import { knowledgeItems, isChildTag, type KnowledgeTag } from "@/lib/knowledge";
import { saveKnowledge } from "@/lib/knowledge.functions";
import type { UniverseState } from "@/lib/types";

const categories = [
  { value: "fact", label: "Факт" },
  { value: "interest", label: "Интерес" },
  { value: "character", label: "Друг" },
  { value: "location", label: "Место" },
  { value: "artifact", label: "Предмет" },
] as const;
export function KnowledgeSheet({ world }: { world: UniverseState }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"child" | "world">("child");
  const [editing, setEditing] = useState<KnowledgeTag | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const query = useQueryClient();
  const save = useServerFn(saveKnowledge);
  const reduced = useReducedMotion();
  const tags = useMemo(
    () => knowledgeItems(world).filter((t) => isChildTag(t) === (tab === "child")),
    [world, tab],
  );
  const spring = reduced
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 220, damping: 25 };
  function edit(tag: KnowledgeTag) {
    setEditing(tag);
    setText(tag.key === "child:age" ? String(world.child.age) : tag.text);
    setError("");
  }
  async function persist(deleted = false) {
    if (!editing || !text.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      await save({
        data: { key: editing.key, category: editing.category, text: text.trim(), deleted },
      });
      await Promise.all([
        query.invalidateQueries({ queryKey: ["parent-chat"] }),
        query.invalidateQueries({ queryKey: ["universe"] }),
      ]);
      setEditing(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось сохранить тег.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Drawer
      open={open}
      onOpenChange={(value) => {
        if (!busy) {
          setOpen(value);
          setEditing(null);
          setError("");
        }
      }}
      shouldScaleBackground={false}
    >
      <DrawerTrigger asChild>
        <Button
          variant="sphere"
          size="icon"
          className="parent-header-button profile-trigger"
          aria-label="Факты, интересы и Вселенная"
          title="Факты, интересы и Вселенная"
        >
          <UserRound />
        </Button>
      </DrawerTrigger>
      <DrawerContent className="app-sheet knowledge-sheet">
        <div className="sheet-top">
          <DrawerTitle className="sr-only">Память Сферы</DrawerTitle>
          <DrawerDescription className="sr-only">
            Факты, интересы и сказочный мир ребёнка
          </DrawerDescription>
          <DrawerClose asChild>
            <Button variant="ghost" size="icon" aria-label="Закрыть память" title="Закрыть">
              <X />
            </Button>
          </DrawerClose>
        </div>
        <div className="sheet-tabs" role="tablist" aria-label="Память Сферы">
          {(
            [
              { id: "child", label: "Факты и интересы", icon: Heart },
              { id: "world", label: "Вселенная", icon: Sparkles },
            ] as const
          ).map((t) => (
            <Button
              key={t.id}
              variant="ghost"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls={`knowledge-${t.id}`}
              className="sheet-tab"
              onClick={() => {
                setTab(t.id);
                setEditing(null);
              }}
            >
              {tab === t.id && (
                <motion.span
                  layoutId="knowledge-tab"
                  className="sheet-tab-active"
                  transition={spring}
                />
              )}
              <t.icon size={16} />
              <span>{t.label}</span>
            </Button>
          ))}
        </div>
        <div
          className="sheet-scroll edge-fade no-scrollbar"
          role="tabpanel"
          id={`knowledge-${tab}`}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              className="knowledge-cloud"
              initial={{ opacity: 0, y: reduced ? 0 : 14, filter: reduced ? "none" : "blur(5px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: reduced ? 0 : -10 }}
              transition={{ duration: reduced ? 0 : 0.28 }}
            >
              {tags.map((tag, i) => (
                <motion.div
                  key={tag.key}
                  layout
                  initial={{ opacity: 0, scale: reduced ? 1 : 0.9, y: reduced ? 0 : 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ ...spring, delay: reduced ? 0 : Math.min(i * 0.035, 0.35) }}
                >
                  <Button
                    variant="tag"
                    className={`knowledge-tag tag-${tag.category}`}
                    onClick={() => edit(tag)}
                  >
                    {tag.text}
                  </Button>
                </motion.div>
              ))}
              {tags.length === 0 && (
                <p className="sheet-empty">
                  {tab === "world"
                    ? "Здесь пока тихо. Ваш сказочный мир ещё впереди."
                    : "Пока нет сохранённых интересов."}
                </p>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
        <AnimatePresence>
          {editing && (
            <motion.form
              className="tag-editor"
              initial={{ opacity: 0, y: reduced ? 0 : 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={spring}
              onSubmit={(e) => {
                e.preventDefault();
                void persist();
              }}
            >
              <div className="tag-editor-heading">
                <span>
                  {editing.key === "child:age"
                    ? "Возраст ребёнка"
                    : editing.key === "child:name"
                      ? "Имя ребёнка"
                      : "Тег памяти"}
                </span>
                <Button
                  variant="ghost"
                  type="button"
                  size="icon"
                  disabled={busy}
                  aria-label="Отменить редактирование"
                  onClick={() => setEditing(null)}
                >
                  <X size={18} />
                </Button>
              </div>
              {!editing.key.startsWith("child:") && (
                <div className="tag-categories">
                  {categories
                    .filter((c) => ["fact", "interest"].includes(c.value) === (tab === "child"))
                    .map((c) => (
                      <Button
                        type="button"
                        key={c.value}
                        variant="tag"
                        aria-pressed={editing.category === c.value}
                        onClick={() => setEditing({ ...editing, category: c.value })}
                      >
                        {c.label}
                      </Button>
                    ))}
                </div>
              )}
              <Input
                aria-label={editing.key === "child:age" ? "Возраст ребёнка" : "Текст тега"}
                value={text}
                type={editing.key === "child:age" ? "number" : "text"}
                min={editing.key === "child:age" ? 2 : undefined}
                max={editing.key === "child:age" ? 12 : undefined}
                maxLength={editing.key === "child:name" ? 30 : 300}
                autoFocus
                onChange={(e) => setText(e.target.value)}
                placeholder="Например, любит космос"
              />
              {error && (
                <p role="alert" className="form-error">
                  {error}
                </p>
              )}
              <div className="tag-editor-actions">
                {editing.key !== "child:name" && editing.key !== "child:age" && (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => void persist(true)}
                    className="text-destructive"
                  >
                    <Trash2 size={16} />
                    Удалить
                  </Button>
                )}
                <Button variant="app" disabled={busy || !text.trim()} type="submit">
                  <Check size={16} />
                  {busy ? "Сохраняю…" : "Сохранить"}
                </Button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
        {!editing && (
          <div className="sheet-bottom">
            <Button
              variant="glass"
              className="sheet-add"
              onClick={() =>
                edit({
                  key: crypto.randomUUID(),
                  text: "",
                  category: tab === "child" ? "fact" : "character",
                  source: "parent",
                  deleted: false,
                })
              }
            >
              <Plus size={20} />
              Добавить
            </Button>
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}
