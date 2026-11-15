import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, CalendarDays, ChevronRight, Clock, Heart, MapPin, Share2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell, RoundButton } from "@/components/AppShell";
import { CharacterAvatar } from "@/components/Avatars";
import { ArtifactArt } from "@/components/ArtifactArt";
import { EntityAudio } from "@/components/EntityAudio";
import { Button } from "@/components/ui/button";
import { StoryPlayer } from "@/components/StoryPlayer";
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from "@/components/ui/carousel";
import { setState, useUniverse } from "@/lib/store";
import { ART } from "@/lib/art";
import { buildTimeline } from "@/lib/audio-engine";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/story/$id")({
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
                <img src={ART[sc.art]} alt={sc.title} className="h-[400px] w-full object-cover" style={{ objectPosition: POS[i % POS.length], transform: i % 2 ? "scale(1.15)" : undefined }} />
                <div className="absolute inset-x-0 bottom-10 px-5"><span className="glass rounded-full px-3 py-1 text-xs font-bold">Сцена {i + 1} · {sc.title}</span></div>
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-night/50 via-transparent to-night" />
        <div className="absolute inset-x-0 top-0 flex justify-between px-5 pt-6">
          <RoundButton label="Назад" onClick={() => router.history.back()}><ArrowLeft className="h-5 w-5" /></RoundButton>
          <div className="flex gap-2">
            <RoundButton label="Поделиться" onClick={() => { navigator.clipboard?.writeText(location.href); toast("Ссылка скопирована"); }}><Share2 className="h-5 w-5" /></RoundButton>
            <RoundButton label="В избранное" onClick={() => setState((s) => ({ ...s, stories: s.stories.map((x) => (x.id === id ? { ...x, favorite: !x.favorite } : x)) }))}>
              <Heart className={cn("h-5 w-5", story.favorite && "fill-primary text-primary")} />
            </RoundButton>
          </div>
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

        <section>
          <h2 className="mb-3 text-lg font-extrabold">Герои</h2>
          <div className="no-scrollbar flex gap-5 overflow-x-auto pb-1">
            <div className="flex w-20 shrink-0 flex-col items-center gap-2 text-center"><CharacterAvatar size={72} /><span className="text-sm font-semibold">{u.child.name}</span></div>
            {chars.map((c) => <div key={c.id} className="flex w-20 shrink-0 flex-col items-center gap-2 text-center"><CharacterAvatar c={c} size={72} /><span className="text-sm leading-tight font-semibold">{c.name}</span></div>)}
          </div>
        </section>

        {loc && (
          <Link to="/universe" className="glass flex items-center gap-3 rounded-2xl px-5 py-4">
            <MapPin className="h-5 w-5 text-primary" /><span className="flex-1 font-bold">{loc.name}</span><ChevronRight className="h-5 w-5 text-muted-foreground" />
          </Link>
        )}

        {arts.length > 0 && (
          <section>
            <h2 className="mb-3 text-lg font-extrabold">Артефакты в сказке</h2>
            <div className="grid grid-cols-2 gap-4">
              {arts.map((a) => <div key={a.id}>
                <div className="relative overflow-hidden rounded-lg"><ArtifactArt artifact={a} /><div className="absolute bottom-2 right-2"><EntityAudio label={a.name} text={`${a.name}. ${a.description}`} magic /></div></div>
                <h3 className="mt-2 text-sm font-semibold">{a.name}</h3>
              </div>)}
            </div>
          </section>
        )}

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
