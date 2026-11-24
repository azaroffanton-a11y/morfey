import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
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
    <main className="reset-screen app-screen">
      <div className="app-atmosphere" aria-hidden="true" />
      <div className="reset-inner">
        <h1 className="text-3xl">Новый пароль</h1>
        {valid ? (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block">
              Пароль
              <Input
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <Button variant="app" disabled={busy} className="app-primary">
              Сохранить пароль
            </Button>
          </form>
        ) : (
          <p className="mt-4">Откройте ссылку из письма для восстановления пароля.</p>
        )}
        <p role="status" className="mt-4">
          {message}
        </p>
      </div>
    </main>
  );
}
