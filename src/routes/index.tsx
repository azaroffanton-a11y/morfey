import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, ChevronRight, Hourglass, Sparkles, WandSparkles } from "lucide-react";
import { toast } from "sonner";
import hero from "@/assets/enchanted-night.jpg";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/AppShell";
import { useUniverse } from "@/lib/store";
import { formatCountdown, msUntilNextStory } from "@/lib/cooldown";
import { createStory } from "@/lib/create-story";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Моя вселенная — сказка на сегодня" },
      { name: "description", content: "Одна кнопка — одна персональная сказка на ночь, озвученная голосом родителя." },
      { property: "og:title", content: "Моя вселенная — сказка на сегодня" },
      { property: "og:description", content: "Одна кнопка — одна персональная сказка на ночь, озвученная голосом родителя." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function greeting(h: number) {
  if (h < 5) return "Доброй ночи";
  if (h < 12) return "Доброе утро";
  if (h < 18) return "Добрый день";
  return "Добрый вечер";
}
const QUESTIONS = ["Какое приключение мы создадим сегодня?", "Куда отправимся этой ночью?", "Кто из друзей ждёт тебя сегодня?"];

const STEPS = ["Вспоминаем всю вселенную…", "Придумываем новый сюжет…", "Пишем сцены и диалоги…", "Расставляем звуки и музыку…", "Раскрашиваем иллюстрации…"];

function Home() {
  const u = useUniverse();
  const nav = useNavigate();
  const [now, setNow] = useState(Date.now());
  const [step, setStep] = useState(0);
  const running = u.job?.status === "running";
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 6000);
    return () => clearInterval(t);
  }, [running]);
  const left = msUntilNextStory(u.lastGeneratedAt, now);
  const q = QUESTIONS[new Date(now).getDate() % QUESTIONS.length];

  async function onCreate() {
    setStep(0);
    try {
      const id = await createStory();
      toast.success("Сказка готова!");
      nav({ to: "/story/$id", params: { id } });
    } catch (e) {
      toast.error("Не получилось создать сказку", { description: e instanceof Error ? e.message : "Попробуйте ещё раз" });
    }
  }

  return (
    <AppShell>
      <section className="relative">
        <img src={hero} alt="Мальчик и лис мечтают под звёздами" width={1024} height={1280} className="home-art w-full object-cover" />
        <div className="absolute inset-0 home-shade" />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-6">
          <div className="flex items-center gap-2 text-primary"><BookOpen className="h-5 w-5" /><span className="text-sm font-semibold">Моя вселенная</span></div>
        </div>
      </section>

      <section className="relative -mt-24 px-6 text-center">
        <h1 className="home-title">{greeting(new Date(now).getHours())},<br />{u.child.name}!</h1>
        <p className="mt-3 text-sm text-foreground/85">{q}</p>

        <div className="mt-6">
          {running ? (
            <div className="mx-auto max-w-xs px-5 py-3">
              <div className="flex items-center justify-center gap-2 font-bold text-primary"><Sparkles className="h-5 w-5 animate-spin [animation-duration:3s]" />Сказка рождается</div>
              <p className="mt-1 text-sm text-muted-foreground">{STEPS[step]}</p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-gold transition-all duration-[6000ms]" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
            </div>
          ) : left === 0 ? (
            <Button onClick={onCreate} className="mx-auto h-14 gap-3 rounded-full px-7 text-base font-semibold shadow-gold">
              <WandSparkles className="h-6 w-6" /> Создать сказку <ArrowRight className="h-5 w-5" />
            </Button>
          ) : (
            <div className="mx-auto max-w-xs px-5 py-3">
              <div className="flex items-center justify-center gap-2 text-sm font-semibold text-muted-foreground"><Hourglass className="h-4 w-4 text-primary" />Следующая сказка через</div>
              <div className="mt-1 font-mono text-3xl font-black  text-primary tabular-nums">{formatCountdown(left)}</div>
              <p className="mt-1 text-xs text-muted-foreground">Одна новая сказка каждые 18 часов — а старые всегда в архиве</p>
            </div>
          )}
        </div>

        <Link to="/archive" className="mt-7 flex items-center gap-4 border-t border-border px-1 py-5 text-left transition hover:border-primary/50">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-secondary"><BookOpen className="h-6 w-6 text-primary" /></div>
          <div className="flex-1"><div className="font-bold">Архив сказок</div><div className="text-sm text-muted-foreground">{u.stories.length} историй по датам</div></div>
          <ChevronRight className="h-5 w-5 text-muted-foreground" />
        </Link>
      </section>

    </AppShell>
  );
}
