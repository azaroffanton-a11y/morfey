import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Clock, Heart } from "lucide-react";
import { AppShell, RoundButton, TopBar } from "@/components/AppShell";
import { useUniverse } from "@/lib/store";
import { ART } from "@/lib/art";
import { buildTimeline } from "@/lib/audio-engine";

export const Route = createFileRoute("/_authenticated/archive")({
  head: () => ({
    meta: [
      { title: "Архив сказок — Моя вселенная" },
      { name: "description", content: "Все созданные сказки вашего ребёнка по датам." },
      { property: "og:title", content: "Архив сказок — Моя вселенная" },
      { property: "og:description", content: "Все созданные сказки вашего ребёнка по датам." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Archive,
});

const monthFmt = new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" });
const dayFmt = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", weekday: "short" });

function Archive() {
  const u = useUniverse();
  const router = useRouter();
  const groups = new Map<string, typeof u.stories>();
  for (const s of u.stories) {
    const k = monthFmt.format(new Date(s.createdAt));
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  return (
    <AppShell>
      <TopBar title="Архив сказок" left={<RoundButton label="Назад" onClick={() => router.history.back()}><ArrowLeft className="h-5 w-5" /></RoundButton>} />
      <div className="space-y-7 px-5">
        {[...groups.entries()].map(([month, list]) => (
          <section key={month}>
            <h2 className="mb-3 text-sm font-bold text-primary uppercase">{month}</h2>
            <div className="space-y-3">
              {list.map((s) => {
                const loc = u.locations.find((l) => l.id === s.locationId);
                const mins = Math.round(buildTimeline(s).total / 60);
                return (
                  <Link key={s.id} to="/story/$id" params={{ id: s.id }} className="flex gap-4 overflow-hidden border-b border-border py-4 transition hover:bg-card/30">
                    <img src={ART[s.scenes[0]?.art ?? "castle"]} alt="" loading="lazy" className="h-28 w-24 shrink-0 rounded-lg object-cover" />
                    <div className="min-w-0 flex-1 py-0.5">
                      <div className="text-xs text-muted-foreground capitalize">{dayFmt.format(new Date(s.createdAt))}</div>
                      <div className="flex items-center gap-1.5 font-semibold">{s.title}{s.favorite && <Heart className="h-3.5 w-3.5 fill-primary text-primary" />}</div>
                      <p className="line-clamp-2 text-sm text-foreground/75">{s.summary}</p>
                      <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{mins} мин</span>
                        {loc && <span className="truncate">{loc.name}</span>}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </AppShell>
  );
}
