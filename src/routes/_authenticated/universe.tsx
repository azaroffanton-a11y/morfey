import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronRight, Gem, LocateFixed, Map as MapIcon, Minus, Plus, Users, X } from "lucide-react";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import { AppShell, TopBar } from "@/components/AppShell";
import { CharacterArt } from "@/components/Avatars";
import mapTexture from "@/assets/map.jpg";
import type { CSSProperties } from "react";
import { ArtifactArt } from "@/components/ArtifactArt";
import { EntityAudio } from "@/components/EntityAudio";
import { Button } from "@/components/ui/button";
import { useUniverse } from "@/lib/store";
import { ART } from "@/lib/art";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/universe")({
  head: () => ({ meta: [
    { title: "Вселенная — карта, друзья и артефакты" },
    { name: "description", content: "Исследуйте карту вашей сказочной вселенной, знакомьтесь с героями и слушайте истории волшебных предметов." },
    { property: "og:title", content: "Вселенная — карта, друзья и артефакты" },
    { property: "og:description", content: "Острова приключений, любимые герои и коллекция волшебных предметов." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Universe,
});

function Universe() {
  const [tab, setTab] = useState<"map" | "friends" | "artifacts">("map");
  const tabs = [{ id: "map", label: "Карта", icon: MapIcon }, { id: "friends", label: "Друзья", icon: Users }, { id: "artifacts", label: "Артефакты", icon: Gem }] as const;
  return (
    <AppShell fullscreen={tab === "map"}>
      {tab !== "map" && <TopBar title="Вселенная" />}
      <div className={cn("z-20 flex justify-center", tab === "map" ? "absolute inset-x-0 top-6 px-4" : "px-5")}>
        <div role="tablist" aria-label="Вселенная" className="app-dock flex gap-1 rounded-full p-1">
          {tabs.map(({ id, label, icon: I }) => <Button key={id} role="tab" aria-selected={tab === id} variant="ghost" onClick={() => setTab(id)} className={cn("h-10 rounded-full px-4 text-xs sm:text-sm", tab === id ? "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground" : "text-muted-foreground")}><I />{label}</Button>)}
        </div>
      </div>
      {tab === "map" ? <MapTab /> : <div className="mt-6" role="tabpanel">{tab === "friends" ? <FriendsTab /> : <ArtifactsTab />}</div>}
    </AppShell>
  );
}

// Stable, non-repeating placement: each new location extends the world without moving earlier islands.
function islandPosition(index: number) {
  if (index === 0) return { x: 0, y: 0 };
  const angle = index * 2.399963229728653;
  const radius = 260 * Math.sqrt(index);
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}

function MapTab() {
  const u = useUniverse();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = u.locations.find((l) => l.id === selectedId);
  const extent = Math.max(950, 300 * Math.sqrt(u.locations.length) + 280);
  const size = extent * 2;
  const positions = new Map(u.locations.map((l, i) => { const p = islandPosition(i); return [l.id, { x: extent + p.x, y: extent + p.y }]; }));
  const edges = u.locations.flatMap((l) => l.links.filter((id) => id > l.id && positions.has(id)).map((id) => [l.id, id] as const));
  return (
    <div className="relative h-[100dvh] w-full overflow-hidden" role="tabpanel">
      <TransformWrapper initialScale={0.8} minScale={0.25} maxScale={2.5} centerOnInit limitToBounds={false} wheel={{ step: 0.002 }} panning={{ excluded: ["map-pin"] }} doubleClick={{ disabled: true }}>
        {({ zoomIn, zoomOut, centerView }) => <>
          <TransformComponent wrapperStyle={{ width: "100%", height: "100%", touchAction: "none" }} contentStyle={{ width: size, height: size }}>
            <div className="map-world relative" style={{ width: size, height: size, "--map-texture": `url(${mapTexture})` } as CSSProperties}>
              <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${size} ${size}`}>
                <defs><filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4" /></filter></defs>
                {edges.map(([a, b]) => { const p = positions.get(a), q = positions.get(b); if (!p || !q) return null;
                  const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, dx = q.x - p.x, dy = q.y - p.y;
                  const cx = mx - dy * 0.18, cy = my + dx * 0.18; const d = `M${p.x},${p.y} Q${cx},${cy} ${q.x},${q.y}`;
                  const stars = [0.3, 0.5, 0.7].map((t) => ({ x: (1 - t) ** 2 * p.x + 2 * (1 - t) * t * cx + t * t * q.x, y: (1 - t) ** 2 * p.y + 2 * (1 - t) * t * cy + t * t * q.y }));
                  return <g key={`${a}-${b}`}>
                    <path d={d} fill="none" stroke="var(--primary)" strokeOpacity="0.35" strokeWidth="6" filter="url(#glow)" />
                    <path d={d} fill="none" stroke="var(--primary)" strokeOpacity="0.75" strokeWidth="1.4" strokeDasharray="2 9" strokeLinecap="round" />
                    {stars.map((st, k) => <circle key={k} cx={st.x} cy={st.y} r={k === 1 ? 3.2 : 2} fill="var(--primary)" className="animate-twinkle" />)}
                  </g>; })}
              </svg>
              {u.locations.map((l) => { const p = positions.get(l.id); if (!p) return null; return <div key={l.id} className="absolute -translate-x-1/2 -translate-y-1/2 text-center" style={{ left: p.x, top: p.y }}>
                <div className="map-shadow pointer-events-none absolute left-1/2 top-[150px] h-8 w-36 -translate-x-1/2" />
                <Button variant="ghost" onClick={() => setSelectedId(l.id)} aria-label={l.name} aria-pressed={selectedId === l.id} className="map-pin map-island relative h-40 w-40 overflow-hidden p-0 hover:bg-transparent">
                  <img src={ART[l.art]} alt={l.name} width={160} height={160} className="pointer-events-none h-full w-full object-cover" draggable={false} />
                </Button>
                <div className="map-label pointer-events-none mx-auto mt-5 max-w-52 font-display text-xl text-foreground">{l.name}</div>
                <div className="pointer-events-none mt-1 text-xs text-muted-foreground">{l.storyIds.length} {l.storyIds.length === 1 ? "сказка" : "сказки"}</div>
              </div>; })}
              {u.locations.length === 0 && <div className="absolute left-1/2 top-1/2 -translate-x-1/2 text-center font-display text-xl">Здесь начинается твоя вселенная</div>}
            </div>
          </TransformComponent>
          <div className="absolute right-4 top-24 z-10 flex flex-col gap-2">
            <Button variant="outline" size="icon" className="app-dock h-11 w-11 rounded-full" onClick={() => zoomIn()} title="Приблизить" aria-label="Приблизить"><Plus /></Button>
            <Button variant="outline" size="icon" className="app-dock h-11 w-11 rounded-full" onClick={() => zoomOut()} title="Отдалить" aria-label="Отдалить"><Minus /></Button>
            <Button variant="outline" size="icon" className="app-dock h-11 w-11 rounded-full" onClick={() => centerView(0.8)} title="В центр" aria-label="В центр"><LocateFixed /></Button>
          </div>
        </>}
      </TransformWrapper>
      {selected && <section className="app-dock absolute bottom-28 left-4 right-4 z-20 mx-auto max-w-md rounded-lg p-5" aria-label={selected.name}>
        <div className="flex items-start justify-between gap-3"><h2 className="text-xl">{selected.name}</h2><Button variant="ghost" size="icon" onClick={() => setSelectedId(null)} aria-label="Закрыть остров" title="Закрыть"><X /></Button></div>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{selected.description}</p>
        <div className="mt-3 max-h-32 overflow-y-auto">
          {selected.storyIds.map((id) => { const s = u.stories.find((x) => x.id === id); return s ? <Button asChild variant="ghost" key={id} className="h-auto w-full justify-between whitespace-normal px-0 py-2 text-left text-primary"><Link to="/story/$id" params={{ id }}>{s.title}<ChevronRight /></Link></Button> : null; })}
        </div>
      </section>}
    </div>
  );
}

function FriendsTab() {
  const u = useUniverse();
  const sorted = [...u.characters].sort((a, b) => b.appearances - a.appearances);
  return <div className="grid grid-cols-2 gap-x-4 gap-y-7 px-5">
    {sorted.map((c) => <article key={c.id} className="min-w-0">
      <div className="relative overflow-hidden rounded-lg"><CharacterArt c={c} /><div className="absolute bottom-2 right-2"><EntityAudio label={c.name} pitch={c.voice.pitch} rate={c.voice.rate} text={`Привет, ${u.child.name}! Это я, ${c.name}. ${c.description}`} /></div></div>
      <h2 className="mt-3 text-lg leading-snug">{c.name}</h2>
      <p className="mt-0.5 text-xs text-primary">{c.kind}</p>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{c.description}</p>
      <p className="mt-2 text-[11px] text-muted-foreground">Вместе в {c.appearances} {c.appearances === 1 ? "сказке" : "сказках"}</p>
    </article>)}
  </div>;
}

function ArtifactsTab() {
  const u = useUniverse();
  return <div className="grid grid-cols-2 gap-x-4 gap-y-7 px-5">
    {u.artifacts.map((a) => { const s = u.stories.find((x) => x.id === a.foundInStoryId); return <article key={a.id} className="min-w-0">
      <div className="relative overflow-hidden rounded-lg"><ArtifactArt artifact={a} /><div className="absolute bottom-2 right-2"><EntityAudio label={a.name} text={`${a.name}. ${a.description}`} magic /></div></div>
      <h2 className="mt-3 text-base leading-snug">{a.name}</h2>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{a.description}</p>
      {s && <Link to="/story/$id" params={{ id: s.id }} className="mt-2 block text-xs text-primary">Из сказки «{s.title}»</Link>}
      <p className="mt-2 text-[11px] text-muted-foreground">{a.usedInStoryIds.length === 0 ? "Тайна ещё впереди" : `Пригодился ${a.usedInStoryIds.length}×`}</p>
    </article>; })}
  </div>;
}
