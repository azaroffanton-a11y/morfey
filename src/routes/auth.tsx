import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import "@lovable.dev/cloud-auth-js/styles.css";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppShell } from "@/components/AppShell";
import { useAccount } from "@/components/AccountSession";
import hero from "@/assets/enchanted-night.jpg";
export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Вход — Моя вселенная" }, { name: "description", content: "Войдите, чтобы открыть сказочный мир вашего ребёнка." }, { property: "og:title", content: "Вход — Моя вселенная" }, { property: "og:description", content: "Ваши сказки и любимые герои на любом устройстве." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AuthPage,
});
function AuthPage() {
  const { user } = useAccount();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => { if (user) void navigate({ to: "/dashboard", replace: true }); }, [user, navigate]);
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setMessage("");
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setMessage("Если аккаунт существует, письмо для смены пароля отправлено.");
      } else if (mode === "signup") {
        const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        setMessage("Проверьте почту и подтвердите регистрацию по ссылке в письме.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await navigate({ to: "/dashboard", replace: true });
      }
    } catch { setMessage("Не удалось продолжить. Проверьте почту, пароль и подтверждение регистрации."); }
    finally { setBusy(false); }
  }
  async function social(provider: "google" | "lovable") {
    setBusy(true); setMessage("");
    try {
      const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: `${window.location.origin}/auth` });
      if (result.error) throw result.error;
      if (!result.redirected) await navigate({ to: "/dashboard", replace: true });
    } catch { setMessage("Вход не завершён. Попробуйте ещё раз."); }
    finally { setBusy(false); }
  }
  return <AppShell nav={false}>
    <div className="relative h-56 overflow-hidden"><img src={hero} alt="Ночной сказочный мир" className="h-full w-full object-cover" /><div className="home-shade absolute inset-0" /></div>
    <main className="mx-auto max-w-sm px-6 pb-10">
      <h1 className="text-center text-4xl">Моя вселенная</h1>
      <h2 className="mt-3 text-center text-2xl">{mode === "signup" ? "Создать аккаунт" : mode === "forgot" ? "Восстановить пароль" : "Войти в свой мир"}</h2>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block text-sm">Электронная почта<Input className="mt-2 h-12" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        {mode !== "forgot" && <label className="block text-sm">Пароль<Input className="mt-2 h-12" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} /></label>}
        <Button disabled={busy} className="h-12 w-full rounded-full" type="submit">{busy ? "Подождите…" : mode === "signup" ? "Зарегистрироваться" : mode === "forgot" ? "Отправить письмо" : "Войти"}</Button>
      </form>
      {message && <p role="status" className="mt-4 text-sm text-primary">{message}</p>}
      {mode !== "forgot" && <div className="mt-5 space-y-3">
        <Button disabled={busy} onClick={() => social("google")} variant="outline" className="google-auth h-12 w-full rounded-full"><svg aria-hidden="true" className="h-[18px] w-[18px]" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>Продолжить с Google</Button>
        <Button disabled={busy} onClick={() => social("lovable")} className="lovable-auth-button h-12 w-full">Продолжить с Lovable</Button>
      </div>}
      <div className="mt-4 flex flex-col items-center"><Button variant="link" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setMessage(""); }}>{mode === "login" ? "Создать аккаунт" : "Уже есть аккаунт? Войти"}</Button>{mode === "login" && <Button variant="link" className="text-muted-foreground" onClick={() => { setMode("forgot"); setMessage(""); }}>Забыли пароль?</Button>}</div>
    </main>
  </AppShell>;
}