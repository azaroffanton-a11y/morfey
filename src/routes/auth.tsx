import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Orbit } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccount } from "@/components/AccountSession";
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
  const reduced = useReducedMotion();
  useEffect(() => {
    if (user) void navigate({ to: "/dashboard", replace: true });
  }, [user, navigate]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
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
  async function google() {
    setBusy(true);
    setMessage("");
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: `${window.location.origin}/auth`,
      });
      if (result.error) throw result.error;
      if (!result.redirected) await navigate({ to: "/dashboard", replace: true });
    } catch {
      setMessage("Вход не завершён. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  }
  function change(value: typeof mode) {
    setMode(value);
    setMessage("");
    setConfirmed(false);
  }
  return (
    <main className="auth-screen app-screen">
      <div className="app-atmosphere" aria-hidden="true" />
      <div className="auth-inner">
        <header className="auth-header">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Вернуться к Сфере"
            onClick={() => void navigate({ to: "/" })}
          >
            <ArrowLeft size={21} />
          </Button>
          <span>Моя вселенная</span>
          <Orbit size={20} aria-hidden="true" />
        </header>
        <AnimatePresence mode="wait">
          <motion.div
            key={mode}
            className="auth-content"
            initial={{ opacity: 0, y: reduced ? 0 : 20, filter: reduced ? "none" : "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: reduced ? 0 : -12 }}
            transition={{ duration: reduced ? 0 : 0.45 }}
          >
            <div className="auth-title">
              <p className="eyebrow">ВАШ ТИХИЙ СКАЗОЧНЫЙ МИР</p>
              <h1>
                {mode === "signup"
                  ? "Давайте\nпознакомимся."
                  : mode === "forgot"
                    ? "Вернёмся\nв ваш мир."
                    : "Рады видеть\nвас снова."}
              </h1>
            </div>
            {confirmed ? (
              <div className="confirmation-state">
                <MailSymbol />
                <h2>Письмо уже в пути</h2>
                <p role="status">{message}</p>
                <Button variant="app" className="app-primary" onClick={() => change("login")}>
                  Перейти ко входу
                  <ArrowRight size={18} />
                </Button>
              </div>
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
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </Button>
                    </div>
                  )}
                  <Button variant="app" disabled={busy} className="app-primary" type="submit">
                    {busy
                      ? "Подождите…"
                      : mode === "signup"
                        ? "Создать аккаунт"
                        : mode === "forgot"
                          ? "Отправить письмо"
                          : "Войти"}
                    <ArrowRight size={18} />
                  </Button>
                </form>
                {message && (
                  <p role="status" className="form-error">
                    {message}
                  </p>
                )}
                {mode !== "forgot" && (
                  <>
                    <div className="auth-divider">
                      <span />
                      или
                      <span />
                    </div>
                    <Button
                      disabled={busy}
                      onClick={() => void google()}
                      variant="glass"
                      className="google-auth app-primary"
                    >
                      <span className="google-g" aria-hidden="true">
                        G
                      </span>
                      Продолжить с Google
                    </Button>
                  </>
                )}
              </>
            )}
            <div className="auth-links">
              <Button
                variant="link"
                disabled={busy}
                onClick={() => change(mode === "login" ? "signup" : "login")}
              >
                {mode === "login" ? "Создать аккаунт" : "Уже есть аккаунт? Войти"}
              </Button>
              {mode === "login" && (
                <Button
                  variant="link"
                  className="text-muted-foreground"
                  onClick={() => change("forgot")}
                >
                  Забыли пароль?
                </Button>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
        <p className="auth-note">Маленькое начало большой истории.</p>
      </div>
    </main>
  );
}
function MailSymbol() {
  return <Orbit className="confirmation-symbol" aria-hidden="true" size={36} />;
}
