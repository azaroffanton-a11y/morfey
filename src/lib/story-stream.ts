import { z } from "zod";
import { storyText } from "./storycraft";

// A scene becomes immutable only after the next complete scene heading arrives.
// Never expose the author's working plan, a title, or a partially written sentence.
export function firstClosedScene(streamed: string) {
  const raw = storyText(streamed);
  const headings = [...raw.matchAll(/^#{2,3}[ \t]+([^\n]+)\n/gm)];
  const first = headings[0];
  const next = headings[1];
  if (!first || !next) return null;
  const text = raw.slice(first.index + first[0].length, next.index).trim();
  if (!text) return null;
  const title = /^#[ \t]+([^\n]+)$/m.exec(raw)?.[1]?.trim() ?? "Сказка на ночь";
  return { title, sceneTitle: first[1]?.trim() ?? "Начало", text };
}

export const earlySceneSchema = z.object({
  type: z.literal("first_scene"),
  requestId: z.string(),
  title: z.string(),
  sceneTitle: z.string(),
  text: z.string().min(1),
  url: z.string().url(),
});
export type EarlyScene = z.infer<typeof earlySceneSchema>;
