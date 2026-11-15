import friends from "@/assets/friends.jpg";
import hero from "@/assets/hero.jpg";
import { Compass, Feather, Flame, Gem, KeyRound, Map, Shell, Sparkles, Star } from "lucide-react";
import type { Character } from "@/lib/types";
import { cn } from "@/lib/utils";

const POS = ["0% 0%", "100% 0%", "0% 100%", "100% 100%"];

/** Square storybook portrait in the same card format as artifact art. */
export function CharacterArt({ c, className }: { c?: Character | null; className?: string }) {
  const sprite = c?.sprite;
  const isHero = !c;
  if (!isHero && (sprite === undefined || sprite < 0)) {
    return <div role="img" aria-label={c?.name} className={cn("grid aspect-square place-items-center bg-accent font-display text-5xl text-primary", className)}>{c?.name.slice(0, 1)}</div>;
  }
  return <div role="img" aria-label={c?.name ?? "Главный герой"} className={cn("aspect-square bg-no-repeat", className)} style={isHero ? { backgroundImage: `url(${hero})`, backgroundSize: "cover", backgroundPosition: "center" } : { backgroundImage: `url(${friends})`, backgroundSize: "200% 200%", backgroundPosition: POS[sprite!] }} />;
}

export function CharacterAvatar({ c, size = 72, className }: { c?: Character | null | undefined; size?: number; className?: string }) {
  const style = { width: size, height: size };
  if (!c) {
    return <div className={cn("rounded-full ring-2 ring-primary/70 bg-cover", className)} style={{ ...style, backgroundImage: `url(${hero})`, backgroundSize: "cover", backgroundPosition: "center 30%" }} />;
  }
  if (c.sprite !== undefined && c.sprite >= 0) {
    return <div className={cn("rounded-full ring-2 ring-primary/50 bg-no-repeat", className)} style={{ ...style, backgroundImage: `url(${friends})`, backgroundSize: "200%", backgroundPosition: POS[c.sprite] }} />;
  }
  return (
    <div className={cn("grid place-items-center rounded-full bg-accent ring-2 ring-primary/50 text-2xl font-extrabold text-primary", className)} style={style}>
      {c.name.slice(0, 1)}
    </div>
  );
}

const ICONS = { gem: Gem, key: KeyRound, compass: Compass, flame: Flame, shell: Shell, feather: Feather, star: Star, map: Map } as const;

export function ArtifactIcon({ icon, className }: { icon: string; className?: string }) {
  const I = ICONS[icon as keyof typeof ICONS] ?? Sparkles;
  return <I className={className} />;
}
