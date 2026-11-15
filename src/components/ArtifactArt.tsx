import treasures from "@/assets/treasures.jpg";
import type { CSSProperties } from "react";
import type { Artifact } from "@/lib/types";
import { cn } from "@/lib/utils";
const cells: Record<string, number> = { gem: 0, key: 1, compass: 2, moon: 3, shell: 4, feather: 5, flame: 6, star: 7, map: 8 };
export function ArtifactArt({ artifact, className }: { artifact: Artifact; className?: string }) {
  const cell = artifact.name.toLowerCase().includes("лун") || artifact.name.toLowerCase().includes("кристалл") ? 3 : cells[artifact.icon] ?? 7;
  return <div role="img" aria-label={artifact.name} className={cn("entity-art", className)} style={{ "--entity-image": `url(${treasures})`, backgroundPosition: `${(cell % 3) * 50}% ${Math.floor(cell / 3) * 50}%` } as CSSProperties} />;
}
