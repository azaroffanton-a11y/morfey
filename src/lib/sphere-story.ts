import { z } from "zod";

export const SPHERE_NARRATION_BUCKET = "sphere-narration";
// A road stretch is a spoken paragraph of three or four sentences; a longer one must
// not cost the whole transition.
export const WAITING_LINE_CHARS = 700;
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

// Until the tale is saved it has no story id: the place inside the streamed opening is
// kept on its request, so a reload during the first scene does not start the tale over.
export const earlyPlaybackSchema = z
  .object({ requestId: z.string().uuid(), elapsed: z.number().finite().min(0) })
  .strict();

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

// The provider delivers speech word by word. Decisions are made over whole turns, so an
// index names a reply, not a fragment of one.
export function dialogueTurns(lines: DialogueLine[]): DialogueLine[] {
  const turns: DialogueLine[] = [];
  for (const line of lines) {
    const last = turns.at(-1);
    if (last && last.role === line.role) last.text += line.text;
    else turns.push({ role: line.role, text: line.text });
  }
  return turns
    .map((turn) => ({ role: turn.role, text: turn.text.trim() }))
    .filter((turn) => turn.text);
}

// The tale's one wonder, decided once by the orchestrator before the road is written and
// handed to the author unchanged: the thing the hero finds at the threshold, the hand
// movement, what is then seen, and where it ends. The same thing is his keepsake at the end.
// Road and tale used to invent their magic separately and the listener got two of them.
export const EMPTY_WONDER = { thing: "", move: "", effect: "", limit: "" };
export const wonderSchema = z
  .object({
    thing: z.string().max(600),
    move: z.string().max(600),
    effect: z.string().max(600),
    limit: z.string().max(600),
  })
  .strict();
export type Wonder = z.infer<typeof wonderSchema>;

export const storyIntentSchema = z
  .object({
    intent: z.enum(["continue", "prepare"]),
    // The talk has what a story can grow from, or is running out: time to offer one.
    ripe: z.boolean().default(false),
    confirmation: z.string().max(8000),
    // Bounded by the dialogue itself: storyConfirmation checks every index.
    offerTurns: z.array(z.number().int().min(0)),
    // The author receives a theme, not the voice's literal invitation. Old decisions read.
    direction: z.string().max(8000).optional(),
    handoff: z.string().max(1600),
    // How tonight's one wonder works, decided before the opening is written.
    rule: z.string().max(1600).default(""),
    // Retired backup lines: accepted in old decisions, never requested from the model.
    waiting: z.array(z.string().max(WAITING_LINE_CHARS)).max(8).default([]),
    // Accepted for earlier decisions; current intent generation does not request it.
    wonder: wonderSchema.optional(),
  })
  .strict();
export type StoryIntent = z.infer<typeof storyIntentSchema>;
// A decision as it may be supplied: defaulted fields are optional.
export type StoryIntentInput = z.input<typeof storyIntentSchema>;

// Meaning is assessed server-side by the model; code verifies evidence, not language.
export function storyConfirmation(lines: DialogueLine[], decision: StoryIntentInput): boolean {
  const { text } = latestCallerRequest(lines);
  return (
    decision.intent === "prepare" &&
    Boolean(text.trim()) &&
    decision.confirmation.trim() === text.trim() &&
    decision.offerTurns.every((index) => lines[index]?.role === "assistant")
  );
}

// The title is for the journal only: narration starts straight with the first scene.
export function narrationText(story: { scenes: { text: string }[] }, scene: number) {
  const part = story.scenes[scene];
  if (!part) throw new Error("Эта часть сказки не найдена.");
  return part.text;
}
