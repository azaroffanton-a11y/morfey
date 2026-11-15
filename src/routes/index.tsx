import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, ChevronRight, Hourglass, Settings, Sparkles, WandSparkles } from "lucide-react";
import { toast } from "sonner";
import hero from "@/assets/hero.jpg";
import mapImg from "@/assets/map.jpg";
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
        <img src={hero} alt="Мальчик и лис мечтают под звёздами" width={896} height={1152} className="h-[560px] w-full object-cover object-top" />
        <div className="absolute inset-0 bg-gradient-to-b from-night/40 via-transparent to-night" />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-6">
          <div className="flex items-center gap-2">
            <BookOpen className="h-8 w-8 text-primary drop-shadow-[0_0_10px_var(--primary)]" />
            <div className="leading-tight font-extrabold text-primary"><div>Моя</div><div>вселенная</div></div>
          </div>
          <Link to="/settings" aria-label="Настройки" className="glass grid h-11 w-11 place-items-center rounded-full"><Settings className="h-5 w-5" /></Link>
        </div>
      </section>

      <section className="relative -mt-40 px-6 text-center">
        <h1 className="text-[2.1rem] leading-tight font-black">{greeting(new Date(now).getHours())},<br />{u.child.name}!</h1>
        <p className="mt-2 text-lg text-foreground/85">{q}</p>

        <div className="mt-6">
          {running ? (
            <div className="glass mx-auto max-w-xs rounded-3xl px-5 py-4">
              <div className="flex items-center justify-center gap-2 font-bold text-primary"><Sparkles className="h-5 w-5 animate-spin [animation-duration:3s]" />Сказка рождается</div>
              <p className="mt-1 text-sm text-muted-foreground">{STEPS[step]}</p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-gold transition-all duration-[6000ms]" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
            </div>
          ) : left === 0 ? (
            <button onClick={onCreate} className="bg-gold shadow-gold animate-pulse-ring mx-auto flex items-center gap-3 rounded-full px-8 py-4 text-xl font-extrabold text-primary-foreground transition active:scale-95">
              <WandSparkles className="h-6 w-6" /> Создать сказку <ArrowRight className="h-5 w-5" />
            </button>
          ) : (
            <div className="glass mx-auto max-w-xs rounded-3xl px-5 py-4">
              <div className="flex items-center justify-center gap-2 text-sm font-semibold text-muted-foreground"><Hourglass className="h-4 w-4 text-primary" />Следующая сказка через</div>
              <div className="mt-1 font-mono text-3xl font-black tracking-wider text-primary tabular-nums">{formatCountdown(left)}</div>
              <p className="mt-1 text-xs text-muted-foreground">Одна новая сказка каждые 18 часов — а старые всегда в архиве</p>
            </div>
          )}
        </div>

        <Link to="/archive" className="glass mt-6 flex items-center gap-4 rounded-2xl px-5 py-4 text-left transition hover:border-primary/50">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-primary/15"><BookOpen className="h-6 w-6 text-primary" /></div>
          <div className="flex-1"><div className="font-bold">Архив сказок</div><div className="text-sm text-muted-foreground">{u.stories.length} историй по датам</div></div>
          <ChevronRight className="h-5 w-5 text-muted-foreground" />
        </Link>
      </section>

      <section className="mt-8 px-6">
        <h2 className="text-xl font-extrabold">Твоя вселенная</h2>
        <p className="text-sm text-muted-foreground">Уже {u.stories.length} приключений · {u.characters.length} друзей · {u.artifacts.length} артефактов</p>
        <Link to="/universe" className="relative mt-3 block h-40 overflow-hidden rounded-2xl shadow-card">
          <img src={mapImg} alt="Карта вселенной" loading="lazy" width={896} height={1152} className="h-full w-full object-cover object-center" />
          <div className="absolute inset-0 bg-gradient-to-r from-night/70 to-transparent" />
          <div className="absolute bottom-3 left-4">
            <div className="flex gap-1">{u.locations.map((l) => <span key={l.id} className="h-2 w-2 rounded-full bg-primary shadow-gold" />)}</div>
            <div className="mt-1 text-sm font-bold">{u.locations.length} островов открыто</div>
          </div>
          <div className="glass absolute right-3 bottom-3 grid h-11 w-11 place-items-center rounded-full"><ArrowRight className="h-5 w-5" /></div>
        </Link>
      </section>
    </AppShell>
  );
}
