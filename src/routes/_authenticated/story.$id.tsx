import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, CalendarDays, ChevronRight, Clock } from "lucide-react";
import { AppShell, RoundButton } from "@/components/AppShell";
import { CharacterArt } from "@/components/Avatars";
import { ArtifactArt } from "@/components/ArtifactArt";
import { EntityAudio } from "@/components/EntityAudio";
import { Button } from "@/components/ui/button";
import { StoryPlayer } from "@/components/StoryPlayer";
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from "@/components/ui/carousel";
import { useUniverse } from "@/lib/store";
import { ART } from "@/lib/art";
import { buildTimeline } from "@/lib/audio-engine";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export const Route = createFileRoute("/_authenticated/story/$id")({
  head: () => ({
    meta: [
      { title: "Сказка — Моя вселенная" },
      { name: "description", content: "Слушайте персональную сказку с иллюстрациями, музыкой и героями вселенной." },
      { property: "og:title", content: "Сказка — Моя вселенная" },
      { property: "og:description", content: "Слушайте персональную сказку с иллюстрациями, музыкой и героями вселенной." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StoryPage,
});

const POS = ["center", "left", "right", "top", "bottom", "30% 40%", "70% 60%", "50% 20%"];

function StoryPage() {
  const { id } = Route.useParams();
  const u = useUniverse();
  const router = useRouter();
  const story = u.stories.find((s) => s.id === id);
  const [api, setApi] = useState<CarouselApi>();
  const [cur, setCur] = useState(0);
  const [showText, setShowText] = useState(false);

  useEffect(() => {
    if (!api) return;
    const h = () => setCur(api.selectedScrollSnap());
    api.on("select", h);
    return () => { api.off("select", h); };
  }, [api]);

  if (!story) {
    return (
      <AppShell><div className="p-10 text-center"><p>Сказка не найдена</p><Link to="/archive" className="mt-4 inline-block text-primary">В архив</Link></div></AppShell>
    );
  }
  const chars = story.characterIds.map((c) => u.characters.find((x) => x.id === c)).filter((item) => item !== undefined);
  const loc = u.locations.find((l) => l.id === story.locationId);
  const arts = story.artifactIds.map((a) => u.artifacts.find((x) => x.id === a)).filter((item) => item !== undefined);
  const mins = Math.round(buildTimeline(story).total / 60);

  return (
    <AppShell>
      <div className="relative">
        <Carousel setApi={setApi} opts={{ loop: false }}>
          <CarouselContent className="ml-0">
            {story.scenes.map((sc, i) => (
              <CarouselItem key={i} className="relative pl-0">
                <img src={ART[sc.art]} alt={sc.title} className="h-[440px] w-full object-cover" style={{ objectPosition: POS[i % POS.length], transform: i % 2 ? "scale(1.15)" : undefined }} />
                              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-night/50 via-transparent to-night" />
        <div className="absolute inset-x-0 top-0 flex justify-between px-5 pt-6">
          <RoundButton label="Назад" onClick={() => router.history.back()}><ArrowLeft className="h-5 w-5" /></RoundButton>
        </div>
        <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
          {story.scenes.map((_, i) => <Button variant="ghost" key={i} aria-label={`Сцена ${i + 1}`} onClick={() => api?.scrollTo(i)} className={cn("h-2 min-h-0 p-0 rounded-full transition-all", i === cur ? "w-5 bg-primary" : "w-2 bg-foreground/40")} />)}
        </div>
      </div>

      <div className="space-y-6 px-5 pt-2">
        <div>
          <h1 className="mt-1 text-3xl font-medium">{story.title}</h1>
          <p className="mt-2 text-foreground/80">{story.summary}</p>
          <div className="mt-3 flex gap-5 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4" />{new Date(story.createdAt).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })}</span>
            <span className="flex items-center gap-1.5"><Clock className="h-4 w-4" />{mins} мин</span>
          </div>
        </div>

        <StoryPlayer story={story} onScene={(i) => api?.scrollTo(i)} />
        <p className="-mt-3 text-center text-xs text-muted-foreground">
          Рассказчик: {u.voice.status === "cloned" ? "голос родителя" : "сказочник (запишите свой голос в настройках)"} · музыка и звуки подстраиваются под сцены
        </p>

        <section aria-label="Мир этой сказки">
          <h2 className="text-2xl">Мир этой сказки</h2>
          {loc && (
            <Link to="/universe" className="entity-card mt-4 flex items-center gap-4 overflow-hidden rounded-2xl p-2 pr-4">
              <img src={ART[loc.art]} alt={loc.name} loading="lazy" width={96} height={96} className="h-20 w-20 shrink-0 rounded-xl object-cover" />
              <div className="min-w-0 flex-1"><p className="text-[11px] uppercase tracking-[0.18em] text-primary/80">Место</p><h3 className="mt-0.5 text-xl leading-tight">{loc.name}</h3></div>
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            </Link>
          )}
          <p className="mt-6 text-[11px] uppercase tracking-[0.18em] text-primary/80">Герои</p>
          <div className="mt-3 grid grid-cols-3 gap-3">
            <EntityTile title={u.child.name} art={<CharacterArt />} />
            {chars.map((c) => <EntityTile key={c.id} title={c.name} art={<CharacterArt c={c} />} audio={<EntityAudio label={c.name} pitch={c.voice.pitch} rate={c.voice.rate} text={`Привет, ${u.child.name}! Это я, ${c.name}.`} />} />)}
          </div>
          {arts.length > 0 && <>
            <p className="mt-6 text-[11px] uppercase tracking-[0.18em] text-primary/80">Находки</p>
            <div className="mt-3 grid grid-cols-3 gap-3">
              {arts.map((a) => <EntityTile key={a.id} title={a.name} art={<ArtifactArt artifact={a} />} audio={<EntityAudio label={a.name} text={`${a.name}. ${a.description}`} magic />} />)}
            </div>
          </>}
        </section>

        <section>
          <Button variant="link" onClick={() => setShowText((v) => !v)} className="px-0 text-sm text-primary">{showText ? "Скрыть текст" : "Читать текст сказки"}</Button>
          {showText && (
            <div className="mt-3 space-y-5">
              {story.scenes.map((sc, i) => (
                <div key={i}><h3 className="font-extrabold text-primary">{i + 1}. {sc.title}</h3><p className="mt-1 leading-relaxed whitespace-pre-line text-foreground/85">{sc.text}</p></div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}

function EntityTile({ title, art, audio }: { title: string; art: ReactNode; audio?: ReactNode }) {
  return <div className="min-w-0">
    <div className="relative overflow-hidden rounded-2xl ring-1 ring-border">{art}{audio && <div className="absolute bottom-1.5 right-1.5 scale-90">{audio}</div>}</div>
    <p className="mt-2 line-clamp-2 text-center text-xs font-medium leading-snug">{title}</p>
  </div>;
}
