import { z } from "zod";

export const SPHERE_VOICE = "ash";
export const SPHERE_NARRATION_BUCKET = "sphere-narration";
export const storyRequestSchema = z.object({ requestId: z.string().uuid() }).strict();
export const waitingSpeechSchema = z
  .object({ requestId: z.string().uuid(), index: z.number().int().min(0).max(7) })
  .strict();
export const narrationSchema = z
  .object({ storyId: z.string().min(1).max(100), scene: z.number().int().min(0).max(7) })
  .strict();
export const playbackSchema = narrationSchema.extend({
  elapsed: z.number().finite().min(0),
  finished: z.boolean(),
  playbackOutcome: z.enum(["completed", "stopped"]).optional(),
});

export type DialogueLine = { role: "user" | "assistant"; text: string };

export function latestCallerRequest(lines: DialogueLine[]) {
  let i = lines.length - 1;
  while (i >= 0 && lines[i]?.role !== "user") i--;
  let text = "";
  while (i >= 0 && lines[i]?.role === "user") {
    text = (lines[i]?.text ?? "") + text;
    i--;
  }
  let offer = "";
  while (i >= 0 && lines[i]?.role === "assistant") {
    offer = (lines[i]?.text ?? "") + offer;
    i--;
  }
  return { text, offer };
}

export function storyConfirmation(lines: DialogueLine[], confirmation: string): boolean {
  const { text, offer } = latestCallerRequest(lines);
  if (!text.trim()) return false;
  if (confirmation.trim() !== text.trim()) return false;
  const normalized = currentStoryChoice(text).toLowerCase().trim();
  // JavaScript's \b is ASCII-only; Russian boundaries use explicit whitespace.
  if (
    /(?:^|[\s,.!?])(?:нет|не надо|не хочу|не рассказывай|потом|позже|отмена)(?:$|[\s,.!?])/u.test(
      normalized,
    )
  )
    return false;
  if (
    /(?:^|[.!?]\s*)(?:расскажи|расскажите|давай|хочу|можешь|можно|пожалуйста|сфера)[\s,].*сказк/u.test(
      normalized,
    )
  )
    return true;
  const offered = /(?:рассказать|расскажу|послушать|начнём|начнем|хочешь|готов).*сказк/iu.test(
    offer,
  );
  return Boolean(
    offered && /^(?:да|давай|хочу|ага|конечно|можно|готов|готова)[.!?,\s]*$/u.test(normalized),
  );
}

export function currentStoryChoice(text: string) {
  // Provider transcripts often omit punctuation. A later direct request can
  // replace a refused topic, but a refusal AFTER that request still cancels it.
  const markers = [
    ...text.matchAll(/(?:^|[\s.!?])(?:расскажи|расскажите)[\s,]+(?:пожалуйста[\s,]+)?сказк/giu),
  ];
  const marker = markers.at(-1);
  if (!marker || marker.index === undefined) return text;
  const before = text.slice(0, marker.index).trim();
  if (/(?:не|не надо|не нужно|не хочу|не стоит)$/iu.test(before) || /[«"“]/u.test(before))
    return text;
  return text.slice(marker.index).trim();
}

// The title is for the journal only: narration starts straight with the first scene.
export function narrationText(story: { scenes: { text: string }[] }, scene: number) {
  const part = story.scenes[scene];
  if (!part) throw new Error("Эта часть сказки не найдена.");
  return part.text;
}
