import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TagLabel } from "@/components/TagLabel";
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
  const validAge = Number.isInteger(Number(age)) && Number(age) >= 2 && Number(age) <= 12;
  const validProfile = Boolean(name.trim()) && validAge;
  const spring = reduced
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 260, damping: 30 };
  function toggle(value: string) {
    setSelected((s) =>
      s.includes(value) ? s.filter((t) => t !== value) : s.length < 30 ? [...s, value] : s,
    );
    navigator.vibrate?.(10);
  }
  function addCustom() {
    if (custom.trim() && selected.length < 30) {
      setSelected((s) => [...new Set([...s, custom.trim()])]);
      setCustom("");
      setCustomOpen(false);
    }
  }
  async function finish() {
    if (busy || !validProfile) return;
    setBusy(true);
    setError("");
    try {
      await save({
        data: {
          name: name.trim(),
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
    <main className="intro-screen auth-screen">
      <div className="intro-inner">
        <header className="intro-header">
          <Button
            variant="sphere"
            size="icon"
            className="parent-header-button"
            aria-label="Назад"
            title="Назад"
            disabled={busy}
            onClick={() => {
              setError("");
              if (step) setStep(0);
              else void navigate({ to: "/auth" });
            }}
          >
            <ArrowLeft />
          </Button>
          <div
            className="intro-progress"
            role="progressbar"
            aria-label="Знакомство"
            aria-valuemin={0}
            aria-valuemax={2}
            aria-valuenow={step + 1}
          >
            <motion.span
              initial={false}
              animate={{ width: step ? "100%" : "50%" }}
              transition={spring}
            />
          </div>
          <span className="intro-count">{step + 1} / 2</span>
        </header>
        <h1 className="sr-only">Знакомство со Сферой</h1>
        <AnimatePresence mode="wait" initial={false}>
          <motion.section
            key={step}
            className="intro-body"
            initial={{ opacity: 0, y: reduced ? 0 : 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduced ? 0 : -12 }}
            transition={spring}
          >
            <div className="intro-title">
              <h2 className="journal-section-title">{step === 0 ? "Ваш ребёнок" : "Интересы"}</h2>
              <p className="journal-section-note">
                {step === 0
                  ? "Имя сделает общение личным, а возраст поможет Сфере подобрать понятные и увлекательные сказки."
                  : `Что любит ${name.trim()}? Первые темы для сказок — дальше Сфера узнает больше в беседах, а вы сможете дополнить их в чате.`}
              </p>
            </div>
            {step === 0 ? (
              <form
                id="intro-form"
                className="intro-fields auth-form"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  if (validProfile) {
                    setError("");
                    setStep(1);
                  }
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
                <div className="intro-age-field">
                  <Button
                    variant="sphere"
                    size="icon"
                    type="button"
                    aria-label="Уменьшить возраст"
                    title="Уменьшить возраст"
                    disabled={!validAge || Number(age) <= 2}
                    onClick={() => {
                      setAge(String(Number(age) - 1));
                      setError("");
                    }}
                  >
                    <Minus />
                  </Button>
                  <Input
                    type="number"
                    inputMode="numeric"
                    placeholder="Возраст"
                    aria-label="Возраст ребёнка"
                    aria-describedby="intro-age-note"
                    value={age}
                    onChange={(e) => {
                      setAge(e.target.value);
                      setError("");
                    }}
                    onBlur={() => {
                      if (age && !validAge)
                        setError("Укажите возраст от 2 до 12 лет, целым числом.");
                    }}
                    min={2}
                    max={12}
                    required
                  />
                  <Button
                    variant="sphere"
                    size="icon"
                    type="button"
                    aria-label="Увеличить возраст"
                    title="Увеличить возраст"
                    disabled={Boolean(age) && (!validAge || Number(age) >= 12)}
                    onClick={() => {
                      setAge(String(age ? Number(age) + 1 : 2));
                      setError("");
                    }}
                  >
                    <Plus />
                  </Button>
                </div>
                <p id="intro-age-note" className="intro-field-note">
                  От 2 до 12 лет
                </p>
              </form>
            ) : (
              <div className="intro-interests no-scrollbar">
                <div className="interest-cloud">
                  {[...interests, ...selected.filter((i) => !interests.includes(i))].map(
                    (value) => (
                      <motion.div key={value} layout transition={spring}>
                        <Button
                          variant="sphere"
                          className="memory-tag memory-tag-interest interest-tag"
                          aria-pressed={selected.includes(value)}
                          title={value}
                          onClick={() => toggle(value)}
                        >
                          <span className="intro-tag-check" aria-hidden="true">
                            {selected.includes(value) && <Check />}
                          </span>
                          <TagLabel text={value} />
                        </Button>
                      </motion.div>
                    ),
                  )}
                  <Button
                    variant="sphere"
                    className="memory-tag memory-tag-interest"
                    disabled={selected.length >= 30}
                    onClick={() => setCustomOpen((v) => !v)}
                    aria-expanded={customOpen}
                  >
                    <Plus />
                    Свой интерес
                  </Button>
                </div>
                <AnimatePresence>
                  {customOpen && (
                    <motion.form
                      className="custom-interest auth-form"
                      initial={{ opacity: 0, y: reduced ? 0 : 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={spring}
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
                        variant="sphere"
                        className="intro-custom-save"
                        size="icon"
                        type="submit"
                        disabled={!custom.trim()}
                        aria-label="Добавить свой интерес"
                        title="Добавить свой интерес"
                      >
                        <Check />
                      </Button>
                    </motion.form>
                  )}
                </AnimatePresence>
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
            variant="sphere"
            className="auth-submit"
            type={step === 0 ? "submit" : "button"}
            form={step === 0 ? "intro-form" : undefined}
            disabled={busy || !validProfile}
            onClick={step === 1 ? () => void finish() : undefined}
          >
            {busy ? "Сохраняю…" : step === 0 ? "Продолжить" : "Познакомиться со Сферой"}
            <ArrowRight />
          </Button>
        </footer>
      </div>
    </main>
  );
}
