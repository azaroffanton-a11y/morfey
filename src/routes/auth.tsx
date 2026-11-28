import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccount } from "@/components/AccountSession";
import { AuthFeatures } from "@/components/AuthFeatures";
export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Знакомство начинается здесь — Моя вселенная" },
      { name: "description", content: "Создайте аккаунт для личного общения ребёнка со Сферой." },
      { property: "og:title", content: "Знакомство начинается здесь — Моя вселенная" },
      { property: "og:description", content: "Войдите в ваш личный сказочный мир." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});
function AuthPage() {
  const { user } = useAccount();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [sent, setSent] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (user) void navigate({ to: "/dashboard", replace: true });
  }, [user, navigate]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    setSent(false);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSent(true);
        setMessage("Если аккаунт существует, письмо для смены пароля отправлено.");
      } else if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        setConfirmed(true);
        setMessage(
          "Подтвердите почту по ссылке в письме. После этого познакомимся с вашим ребёнком.",
        );
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await navigate({ to: "/dashboard", replace: true });
      }
    } catch {
      setMessage("Не удалось продолжить. Проверьте почту, пароль и подтверждение регистрации.");
    } finally {
      setBusy(false);
    }
  }
  function change(value: typeof mode) {
    setMode(value);
    setMessage("");
    setConfirmed(false);
  }
  const title = confirmed
    ? "Письмо уже в пути"
    : mode === "signup"
      ? "Создать аккаунт"
      : mode === "forgot"
        ? "Восстановить пароль"
        : "Вход";
  const note = confirmed
    ? message
    : mode === "signup"
      ? "Аккаунт хранит сказки, беседы со Сферой и всё, что она узнала о ребёнке."
      : mode === "forgot"
        ? "Укажите почту аккаунта — пришлём ссылку для нового пароля."
        : "Войдите по почте, чтобы вернуться к своим сказкам и беседам.";
  return (
    <main className="auth-screen">
      <div className="auth-inner">
        <header className="auth-header">
          <button
            type="button"
            className="parent-header-button"
            aria-label="Вернуться к Сфере"
            onClick={() => void navigate({ to: "/" })}
          >
            <ArrowLeft size={20} />
          </button>
        </header>
        <h1 className="sr-only">Моя вселенная</h1>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={confirmed ? "confirmed" : mode}
            className="auth-content"
            initial={{ opacity: 0, y: reduced ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduced ? 0 : -8 }}
            transition={{ duration: reduced ? 0 : 0.28 }}
          >
            {mode === "signup" && !confirmed && <AuthFeatures />}
            <h2 className="journal-section-title">{title}</h2>
            <p className="journal-section-note" role={confirmed ? "status" : undefined}>
              {note}
            </p>
            {confirmed ? (
              <button type="button" className="auth-submit" onClick={() => change("login")}>
                Перейти ко входу
              </button>
            ) : (
              <>
                <form onSubmit={submit} className="auth-form">
                  <Input
                    type="email"
                    placeholder="Электронная почта"
                    aria-label="Электронная почта"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  {mode !== "forgot" && (
                    <div className="password-field">
                      <Input
                        type={showPassword ? "text" : "password"}
                        placeholder="Пароль"
                        aria-label="Пароль"
                        autoComplete={mode === "signup" ? "new-password" : "current-password"}
                        minLength={8}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  )}
                  <button disabled={busy} className="auth-submit" type="submit">
                    {busy
                      ? "Подождите…"
                      : mode === "signup"
                        ? "Создать аккаунт"
                        : mode === "forgot"
                          ? "Отправить письмо"
                          : "Войти"}
                  </button>
                </form>
                {message && (
                  <p role="status" className={mode === "forgot" && sent ? "auth-status" : "form-error"}>
                    {message}
                  </p>
                )}
              </>
            )}
            <div className="auth-links">
              <button
                type="button"
                disabled={busy}
                onClick={() => change(mode === "login" ? "signup" : "login")}
              >
                {mode === "login" ? "Создать аккаунт" : "Уже есть аккаунт? Войти"}
              </button>
              {mode === "login" && (
                <button type="button" onClick={() => change("forgot")}>
                  Забыли пароль?
                </button>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </main>
  );
}
