import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { completeIntroduction } from "@/lib/knowledge.functions";
import { cloudWorldQuery } from "@/lib/cloud-world";
const interests = [
  "Космос",
  "Динозавры",
  "Машинки",
  "Изобретения",
  "Волшебные существа",
  "Лесные зверята",
  "Морские глубины",
  "Конструкторы",
  "Сказки",
  "Супергерои",
  "Рисование",
  "Музыка",
];
export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({
    meta: [
      { title: "Знакомство со Сферой — Моя вселенная" },
      {
        name: "description",
        content: "Имя, возраст и интересы ребёнка для вашего личного сказочного мира.",
      },
      { property: "og:title", content: "Знакомство со Сферой — Моя вселенная" },
      { property: "og:description", content: "Начало вашего знакомства со Сферой." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    const world = await context.queryClient.ensureQueryData(cloudWorldQuery(context.userId));
    if (world?.onboardingComplete) throw redirect({ to: "/dashboard" });
  },
  component: Introduction,
});
function Introduction() {
  const { userId: owner } = Route.useRouteContext();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [custom, setCustom] = useState("");
  const [customOpen, setCustomOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const reduced = useReducedMotion();
  const save = useServerFn(completeIntroduction);
  const query = useQueryClient();
  const navigate = useNavigate();
  function toggle(value: string) {
    setSelected((s) =>
      s.includes(value) ? s.filter((t) => t !== value) : s.length < 30 ? [...s, value] : s,
    );
  }
  function addCustom() {
    if (custom.trim() && selected.length < 30) {
      setSelected((s) => [...new Set([...s, custom.trim()])]);
      setCustom("");
      setCustomOpen(false);
    }
  }
  async function finish() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await save({
        data: {
          name,
          age: Number(age),
          interests: [...new Set([...selected, ...(custom.trim() ? [custom.trim()] : [])])],
        },
      });
      await query.fetchQuery(cloudWorldQuery(owner));
      await navigate({ to: "/dashboard", replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось сохранить знакомство.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="intro-screen app-screen">
      <div className="app-atmosphere" aria-hidden="true" />
      <div className="intro-inner">
        <header className="intro-header">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Назад"
            disabled={busy}
            onClick={() => (step ? setStep(0) : void navigate({ to: "/auth" }))}
          >
            <ArrowLeft size={21} />
          </Button>
          <div className="intro-progress" aria-label={`Шаг ${step + 1} из 2`}>
            <motion.span
              initial={false}
              animate={{ width: step ? "100%" : "50%" }}
              transition={{ duration: reduced ? 0 : 0.65 }}
            />
          </div>
          <span className="intro-count">{step + 1} / 2</span>
        </header>
        <AnimatePresence mode="wait">
          <motion.section
            key={step}
            className="intro-body"
            initial={{
              opacity: 0,
              y: reduced ? 0 : 24,
              scale: reduced ? 1 : 0.97,
              filter: reduced ? "none" : "blur(8px)",
            }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: reduced ? 0 : -18, filter: reduced ? "none" : "blur(6px)" }}
            transition={{ duration: reduced ? 0 : 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="intro-title">
              <p className="eyebrow">ДАВАЙТЕ ПОЗНАКОМИМСЯ</p>
              <h1>
                {step === 0
                  ? "Как зовут\nвашего ребёнка?"
                  : `Что любит\n${name.trim() || "ваш ребёнок"}?`}
              </h1>
            </div>
            {step === 0 ? (
              <form
                id="intro-form"
                className="intro-fields"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (name.trim() && Number(age) >= 2 && Number(age) <= 12) setStep(1);
                }}
              >
                <Input
                  placeholder="Имя ребёнка"
                  aria-label="Имя ребёнка"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={30}
                  autoComplete="off"
                  required
                />
                <Input
                  type="number"
                  inputMode="numeric"
                  placeholder="Возраст"
                  aria-label="Возраст ребёнка"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  min={2}
                  max={12}
                  required
                />
              </form>
            ) : (
              <div className="intro-interests edge-fade no-scrollbar">
                <div className="interest-cloud">
                  {[...interests, ...selected.filter((i) => !interests.includes(i))].map(
                    (value, i) => (
                      <motion.div
                        key={value}
                        initial={{ opacity: 0, y: reduced ? 0 : 18, scale: reduced ? 1 : 0.8 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{
                          type: "spring",
                          stiffness: 180,
                          damping: 21,
                          delay: reduced ? 0 : Math.min(i * 0.045, 0.45),
                        }}
                      >
                        <Button
                          variant="tag"
                          className="interest-tag"
                          aria-pressed={selected.includes(value)}
                          onClick={() => toggle(value)}
                        >
                          {selected.includes(value) && <Check size={15} />}
                          {value}
                        </Button>
                      </motion.div>
                    ),
                  )}
                  <Button variant="tag" onClick={() => setCustomOpen(true)}>
                    <Plus size={17} />
                    Свой интерес
                  </Button>
                </div>
                {customOpen && (
                  <form
                    className="custom-interest"
                    onSubmit={(e) => {
                      e.preventDefault();
                      addCustom();
                    }}
                  >
                    <Input
                      placeholder="Свой интерес"
                      aria-label="Свой интерес"
                      autoFocus
                      maxLength={100}
                      value={custom}
                      onChange={(e) => setCustom(e.target.value)}
                    />
                    <Button
                      variant="app"
                      size="icon"
                      type="submit"
                      disabled={!custom.trim()}
                      aria-label="Добавить свой интерес"
                    >
                      <Plus />
                    </Button>
                  </form>
                )}
              </div>
            )}
          </motion.section>
        </AnimatePresence>
        <footer className="intro-footer">
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <Button
            variant="app"
            className="app-primary"
            type={step === 0 ? "submit" : "button"}
            form={step === 0 ? "intro-form" : undefined}
            disabled={
              busy ||
              !name.trim() ||
              !Number.isInteger(Number(age)) ||
              Number(age) < 2 ||
              Number(age) > 12
            }
            onClick={step === 1 ? () => void finish() : undefined}
          >
            {busy ? "Сохраняю…" : step === 0 ? "Продолжить" : "Познакомиться со Сферой"}
            <ArrowRight size={19} />
          </Button>
        </footer>
      </div>
    </main>
  );
}
