import friends from "@/assets/friends.jpg";
import hero from "@/assets/hero.jpg";
import { Compass, Feather, Flame, Gem, KeyRound, Map, Shell, Sparkles, Star } from "lucide-react";
import type { Character } from "@/lib/types";
import { cn } from "@/lib/utils";

const POS = ["0% 0%", "100% 0%", "0% 100%", "100% 100%"];

export function CharacterAvatar({ c, size = 72, className }: { c?: Character | null | undefined; size?: number; className?: string }) {
  const style = { width: size, height: size };
  if (!c) {
    return <div className={cn("rounded-full ring-2 ring-primary/70 bg-cover", className)} style={{ ...style, backgroundImage: `url(${hero})`, backgroundSize: "300%", backgroundPosition: "18% 42%" }} />;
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
