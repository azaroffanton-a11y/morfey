import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Новый пароль — Моя вселенная" },
      { name: "description", content: "Безопасное восстановление доступа к вашей вселенной." },
      { property: "og:title", content: "Новый пароль — Моя вселенная" },
      { property: "og:description", content: "Восстановите доступ к вашим сказкам." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});
function ResetPassword() {
  const [valid, setValid] = useState(false);
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    const recovery = window.location.hash.includes("type=recovery");
    void supabase.auth.getUser().then(({ data }) => setValid(recovery && !!data.user));
  }, []);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setMessage("Не удалось сменить пароль. Запросите новую ссылку.");
    else {
      setMessage("Пароль изменён");
      await navigate({ to: "/dashboard", replace: true });
    }
  }
  return (
    <main className="auth-screen">
      <div className="auth-inner auth-inner-centered">
        <div className="auth-content">
          <h1 className="sr-only">Моя вселенная</h1>
          <h2 className="journal-section-title">Новый пароль</h2>
          <p className="journal-section-note">
            {valid
              ? "Придумайте пароль не короче восьми символов."
              : "Откройте ссылку из письма для восстановления пароля."}
          </p>
          {valid && (
            <form onSubmit={submit} className="auth-form">
              <Input
                type="password"
                placeholder="Новый пароль"
                aria-label="Новый пароль"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button disabled={busy} className="auth-submit" type="submit">
                {busy ? "Подождите…" : "Сохранить пароль"}
              </button>
            </form>
          )}
          {message && (
            <p role="status" className="form-error">
              {message}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
