import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronRight, Gem, Map as MapIcon, Sparkles, Users, Volume2 } from "lucide-react";
import mapImg from "@/assets/map.jpg";
import { AppShell, TopBar } from "@/components/AppShell";
import { ArtifactIcon, CharacterAvatar } from "@/components/Avatars";
import { useUniverse } from "@/lib/store";
import { ART } from "@/lib/art";
import { speak } from "@/lib/audio-engine";
import type { Character } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/universe")({
  head: () => ({
    meta: [
      { title: "Вселенная — карта, друзья и артефакты" },
      { name: "description", content: "Парящие острова сказок, друзья ребёнка и найденные волшебные предметы." },
      { property: "og:title", content: "Вселенная — карта, друзья и артефакты" },
      { property: "og:description", content: "Парящие острова сказок, друзья ребёнка и найденные волшебные предметы." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Universe,
});

// Island anchor points on the map illustration (percent).
const SPOTS = [
  { x: 28, y: 22 }, { x: 78, y: 36 }, { x: 40, y: 70 }, { x: 72, y: 72 }, { x: 15, y: 46 },
  { x: 88, y: 12 }, { x: 60, y: 10 }, { x: 52, y: 48 }, { x: 18, y: 88 }, { x: 86, y: 90 },
];
const dateFmt = (d: string) => new Date(d).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });

function Universe() {
  const [tab, setTab] = useState<"map" | "friends" | "artifacts">("map");
  const tabs = [
    { id: "map", label: "Карта", icon: MapIcon },
    { id: "friends", label: "Друзья", icon: Users },
    { id: "artifacts", label: "Артефакты", icon: Gem },
  ] as const;
  return (
    <AppShell>
      <TopBar title="Вселенная" right={<Sparkles className="h-6 w-6 text-primary" />} />
      <div className="flex gap-2 px-5">
        {tabs.map(({ id, label, icon: I }) => (
          <button key={id} onClick={() => setTab(id)} className={cn("flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-sm font-bold transition", tab === id ? "bg-gold text-primary-foreground shadow-gold" : "glass text-foreground/80")}>
            <I className="h-4 w-4" />{label}
          </button>
        ))}
      </div>
      <div className="mt-4">{tab === "map" ? <MapTab /> : tab === "friends" ? <FriendsTab /> : <ArtifactsTab />}</div>
    </AppShell>
  );
}

function MapTab() {
  const u = useUniverse();
  const [sel, setSel] = useState(u.locations[0]?.id);
  const pos = (id: string) => SPOTS[Math.max(0, u.locations.findIndex((l) => l.id === id)) % SPOTS.length]!;
  const selected = u.locations.find((l) => l.id === sel);
  const edges = u.locations.flatMap((l) => l.links.filter((t) => t > l.id && u.locations.some((x) => x.id === t)).map((t) => [l.id, t] as const));
  return (
    <>
      <div className="relative mx-5 aspect-[896/1000] overflow-hidden rounded-3xl shadow-card">
        <img src={mapImg} alt="Карта парящих островов" className="absolute inset-0 h-full w-full object-cover" />
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          {edges.map(([a, b]) => { const p = pos(a), q = pos(b); return <line key={a + b} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="var(--primary)" strokeWidth="0.6" strokeDasharray="1 1.6" strokeLinecap="round" className="animate-twinkle" />; })}
        </svg>
        {u.locations.map((l) => {
          const p = pos(l.id);
          const active = l.id === sel;
          return (
            <button key={l.id} onClick={() => setSel(l.id)} aria-label={l.name} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
              {active ? (
                <span className="animate-floaty block h-14 w-14 rounded-full border-4 border-primary bg-cover bg-center shadow-gold" style={{ backgroundImage: `url(${ART[l.art]})` }} />
              ) : (
                <span className="block h-5 w-5 rounded-full border-2 border-foreground bg-primary/70 shadow-gold" />
              )}
            </button>
          );
        })}
        {selected && (
          <div className="glass absolute inset-x-3 bottom-3 rounded-2xl p-3">
            <div className="font-extrabold">{selected.name}</div>
            <p className="text-xs text-foreground/75">{selected.description}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {selected.storyIds.map((sid) => { const s = u.stories.find((x) => x.id === sid); return s && (
                <Link key={sid} to="/story/$id" params={{ id: sid }} className="flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1 text-xs font-semibold text-primary">{s.title}<ChevronRight className="h-3 w-3" /></Link>
              ); })}
            </div>
          </div>
        )}
      </div>
      <section className="mt-6 px-5">
        <h2 className="mb-3 text-lg font-extrabold">Последние приключения</h2>
        <div className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 pb-2">
          {u.stories.slice(0, 8).map((s) => (
            <Link key={s.id} to="/story/$id" params={{ id: s.id }} className="relative h-44 w-32 shrink-0 overflow-hidden rounded-2xl shadow-card">
              <img src={ART[s.scenes[0]?.art ?? "castle"]} alt="" loading="lazy" className="h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-night via-night/30 to-transparent" />
              <div className="absolute bottom-2 left-2.5 right-2"><div className="text-sm leading-tight font-bold">{s.title}</div><div className="text-xs text-muted-foreground">{dateFmt(s.createdAt)}</div></div>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}

function FriendsTab() {
  const u = useUniverse();
  const [speaking, setSpeaking] = useState<string | null>(null);
  function preview(c: Character) {
    speechSynthesis?.cancel();
    setSpeaking(c.id);
    const first = c.speechStyle.includes("Позвольте") ? "Позвольте заметить" : "Привет";
    speak(`${first}, ${u.child.name}! Это я, ${c.name}. Мы ещё обязательно встретимся.`, { pitch: c.voice.pitch, rate: c.voice.rate, onEnd: () => setSpeaking(null) });
  }
  const sorted = [...u.characters].sort((a, b) => b.appearances - a.appearances);
  return (
    <div className="space-y-3 px-5">
      {sorted.map((c) => {
        const last = u.stories.findIndex((s) => s.id === c.lastStoryId);
        return (
          <div key={c.id} className="glass flex gap-4 rounded-2xl p-4">
            <CharacterAvatar c={c} size={64} className="shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div><div className="font-extrabold">{c.name}</div><div className="text-xs text-primary">{c.kind}</div></div>
                <button onClick={() => preview(c)} aria-label={`Послушать голос: ${c.name}`} className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full", speaking === c.id ? "bg-gold text-primary-foreground animate-pulse-ring" : "bg-accent text-primary")}><Volume2 className="h-4 w-4" /></button>
              </div>
              <p className="mt-1 text-sm text-foreground/80">{c.description}</p>
              <p className="mt-1 text-xs text-muted-foreground italic">Манера речи: {c.speechStyle}</p>
              <div className="mt-2 text-xs text-muted-foreground">{c.appearances} {c.appearances === 1 ? "сказка" : "сказки"} · {last > 2 ? "давно не виделись — скоро вернётся" : "недавно в гостях"}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ArtifactsTab() {
  const u = useUniverse();
  return (
    <div className="grid grid-cols-2 gap-3 px-5">
      {u.artifacts.map((a) => {
        const s = u.stories.find((x) => x.id === a.foundInStoryId);
        const waiting = a.usedInStoryIds.length === 0;
        return (
          <div key={a.id} className="glass flex flex-col rounded-2xl p-4">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/15 shadow-gold"><ArtifactIcon icon={a.icon} className="h-7 w-7 text-primary" /></div>
            <div className="mt-3 leading-tight font-extrabold">{a.name}</div>
            <p className="mt-1 flex-1 text-xs text-foreground/75">{a.description}</p>
            {s && <Link to="/story/$id" params={{ id: s.id }} className="mt-2 text-xs text-primary">Найден: «{s.title}»</Link>}
            <span className={cn("mt-2 self-start rounded-full px-2 py-0.5 text-[10px] font-bold", waiting ? "bg-accent text-primary-glow" : "bg-muted text-muted-foreground")}>{waiting ? "ждёт своего часа" : `пригодился ${a.usedInStoryIds.length}×`}</span>
          </div>
        );
      })}
    </div>
  );
}
