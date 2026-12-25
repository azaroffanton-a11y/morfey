import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { useAccount } from "@/components/AccountSession";
import {
  accessMessage,
  codeDigits,
  CODE_MAX,
  CODE_MIN,
  RESEND_SECONDS,
  type AccessFailure,
} from "@/lib/access-messages";

type Step = "email" | "code";

function failureOf(error: unknown): AccessFailure {
  if (typeof error !== "object" || error === null) return {};
  const value = error as { code?: unknown; status?: unknown; name?: unknown };
  return {
    ...(typeof value.code === "string" ? { code: value.code } : {}),
    ...(typeof value.status === "number" ? { status: value.status } : {}),
    ...(typeof value.name === "string" ? { name: value.name } : {}),
  };
}

/** Sign-in and registration share one path: the address, then the code from the letter. */
export function EmailCodeAccess({ intent }: { intent: "signin" | "signup" }) {
  const { user } = useAccount();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [wait, setWait] = useState(0);
  const [resent, setResent] = useState(false);
  const codeField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) void navigate({ to: "/dashboard", replace: true });
  }, [user, navigate]);
  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);
  useEffect(() => {
    if (step === "code") codeField.current?.focus();
  }, [step]);

  async function sendCode() {
    const { error: failed } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true, emailRedirectTo: window.location.origin },
    });
    if (failed) throw failed;
    setWait(RESEND_SECONDS);
  }
  async function run(action: () => Promise<void>, failedStep: "send" | "code") {
    setBusy(true);
    setError("");
    setResent(false);
    try {
      await action();
    } catch (failed) {
      setError(accessMessage(failureOf(failed), failedStep));
    } finally {
      setBusy(false);
    }
  }
  function submitEmail(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      await sendCode();
      setCode("");
      setStep("code");
    }, "send");
  }
  function submitCode(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      const { error: failed } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code,
        type: "email",
      });
      if (failed) throw failed;
      await navigate({ to: "/dashboard", replace: true });
    }, "code");
  }
  function resend() {
    void run(async () => {
      await sendCode();
      setResent(true);
    }, "send");
  }
  function show(next: Step) {
    setError("");
    setResent(false);
    setStep(next);
  }

  const title =
    step === "code"
      ? "Проверьте почту"
      : intent === "signup"
          ? "Создать аккаунт"
          : "С возвращением";
  return (
    <main className="auth-screen">
      <div className="auth-inner">
        <header className="auth-header">
          {step === "email" ? (
            <Link to="/" className="parent-header-button" aria-label="Назад">
              <ArrowLeft size={20} />
            </Link>
          ) : (
            <button
              type="button"
              className="parent-header-button"
              aria-label="Назад"
              onClick={() => show("email")}
            >
              <ArrowLeft size={20} />
            </button>
          )}
        </header>
        <h1 className="sr-only">Морфей</h1>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            className="auth-content"
            initial={{ opacity: 0, y: reduced ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduced ? 0 : -8 }}
            transition={{ duration: reduced ? 0 : 0.28 }}
          >
            <h2 className="journal-section-title">{title}</h2>
            {step === "code" ? (
              <p className="journal-section-note">
                Письмо отправлено на <span className="auth-address">{email.trim()}</span>. Введите
                код из него или откройте ссылку в письме.
              </p>
            ) : (
              <p className="journal-section-note">
                {intent === "signup"
                    ? "Укажите почту — пришлём код. Пароль придумывать не нужно."
                    : "Укажите почту аккаунта — пришлём код для входа."}
              </p>
            )}
            {step === "email" && (
              <form onSubmit={submitEmail} className="auth-form">
                <Input
                  type="email"
                  inputMode="email"
                  placeholder="Электронная почта"
                  aria-label="Электронная почта"
                  autoComplete="email"
                  autoCapitalize="none"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
                <button disabled={busy} className="auth-submit" type="submit">
                  {busy ? "Отправляем…" : "Получить код"}
                </button>
              </form>
            )}
            {step === "code" && (
              <form onSubmit={submitCode} className="auth-form">
                <Input
                  ref={codeField}
                  className="auth-code"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="Код из письма"
                  aria-label="Код из письма"
                  autoComplete="one-time-code"
                  maxLength={CODE_MAX + 4}
                  required
                  value={code}
                  onChange={(event) => setCode(codeDigits(event.target.value))}
                />
                <button
                  disabled={busy || code.length < CODE_MIN}
                  className="auth-submit"
                  type="submit"
                >
                  {busy ? "Проверяем…" : "Продолжить"}
                </button>
              </form>
            )}
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            {resent && !error && (
              <p role="status" className="auth-status">
                Отправили письмо ещё раз.
              </p>
            )}
            <div className="auth-links">
              {step === "code" && (
                <>
                  <button type="button" disabled={busy || wait > 0} onClick={resend}>
                    {wait > 0 ? `Отправить ещё раз через ${wait} с` : "Отправить письмо ещё раз"}
                  </button>
                  <button type="button" disabled={busy} onClick={() => show("email")}>
                    Изменить почту
                  </button>
                  <p className="auth-hint">Письма нет? Загляните в «Спам».</p>
                </>
              )}
              {step === "email" &&
                (intent === "signup" ? (
                  <Link to="/auth">Уже есть аккаунт? Войти</Link>
                ) : (
                  <Link to="/signup">Создать аккаунт</Link>
                ))}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </main>
  );
}
