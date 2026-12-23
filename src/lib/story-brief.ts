import { z } from "zod";
import {
  latestCallerRequest,
  storyConfirmation,
  WAITING_LINE_CHARS,
  wonderSchema,
  type DialogueLine,
  type StoryIntentInput,
} from "./sphere-story";
import { storyHandoff, storyWaitingLines } from "./child-conversation";

export const storyBriefSchema = z
  .object({
    source: z.literal("confirmed_dialogue"),
    request: z.string().trim().min(1).max(8000),
    acceptedOffer: z.string().max(8000),
    callerTurns: z.array(z.string().max(8000)).max(32),
    // Tonight's talk before the tale, in order: the Sphere's accepted lines (hook,
    // responses, invitation) and everything the child said from the first of them on.
    // The author takes from it what the child told about himself and what lit him up.
    prologue: z
      .array(
        z.object({ speaker: z.enum(["sphere", "child"]), text: z.string().max(8000) }).strict(),
      )
      .max(80)
      .default([]),
    // The Sphere line the request answers when the child did not accept it as the theme:
    // the author needs it to understand "not that one" and must not build on a declined idea.
    answeredLine: z.string().max(8000).default(""),
    // Spoken before and during writing: the threshold and the road, which the tale
    // picks up without repeating.
    handoff: z.string().max(1600),
    waiting: z.array(z.string().max(WAITING_LINE_CHARS)).max(8).default([]),
    // Retired: the wonder's rule once decided before the opening; kept so stored requests read.
    rule: z.string().max(400).default(""),
    // The tale's only wonder, as decided before the road was written; absent when the
    // tale has no road. `heroThing` is a retired field of earlier stored requests.
    wonder: wonderSchema.optional(),
    heroThing: z.string().max(120).optional(),
    // The interest that led the evening, recorded by the server so the next evenings
    // turn away from it. `start` is a retired field of earlier stored requests.
    evening: z
      .object({
        interest: z.string().max(300).nullable(),
        start: z.string().max(120).optional(),
      })
      .strict()
      .optional(),
    // The listening child's profile name, only so the waiting lines stress it correctly.
    listener: z.string().max(120).optional(),
    // Short author direction; absent in earlier requests, whose original context still reads.
    direction: z.string().max(8000).optional(),
    // Retired field of earlier stored requests is accepted and ignored.
    openingImage: z.string().max(1600).optional(),
  })
  .strict();
export type StoryBrief = z.infer<typeof storyBriefSchema>;
const storedRequestSchema = z
  .object({
    kind: z.literal("sphere_story_brief"),
    version: z.literal(1),
    confirmation: z.string().min(1).max(8000),
    brief: storyBriefSchema,
  })
  .strict();

export function prepareStoryBrief(
  lines: DialogueLine[],
  candidate: string,
  waiting: string[] = [],
  // Retained caller contract; variation is handled by the intent model, not text filters.
  previousSpeech: string[] = [],
  decision: StoryIntentInput,
  listener?: string,
  evening?: { interest: string | null },
): StoryBrief {
  const { text } = latestCallerRequest(lines);
  if (!storyConfirmation(lines, decision)) throw new Error("Story needs current confirmation");
  const acceptedOffer = [...new Set(decision.offerTurns)]
    .sort((a, b) => a - b)
    .map((index) => lines[index]?.text.trim() ?? "")
    .join("\n")
    .slice(-8000);
  const accepted = new Set(decision.offerTurns);
  const sceneStart = Math.min(...accepted);
  const prologue = lines
    .flatMap((line, index) =>
      index < sceneStart || (line.role === "assistant" && !accepted.has(index)) || !line.text.trim()
        ? []
        : [
            {
              speaker: line.role === "assistant" ? ("sphere" as const) : ("child" as const),
              text: line.text.trim().slice(0, 8000),
            },
          ],
    )
    .slice(-80);
  let before = lines.length - 1;
  while (before >= 0 && lines[before]?.role !== "user") before--;
  while (before >= 0 && lines[before]?.role === "user") before--;
  const answeredLine =
    before >= 0 && !decision.offerTurns.includes(before)
      ? (lines[before]?.text.trim() ?? "").slice(-8000)
      : "";
  const tidy = (text: string | undefined) => (text ?? "").replace(/\s+/gu, " ").trim();
  const wonder = {
    thing: tidy(decision.wonder?.thing),
    move: tidy(decision.wonder?.move),
    effect: tidy(decision.wonder?.effect),
    limit: tidy(decision.wonder?.limit),
  };
  return storyBriefSchema.parse({
    source: "confirmed_dialogue",
    request: text,
    ...(decision.direction !== undefined ? { direction: decision.direction.trim() } : {}),
    acceptedOffer,
    answeredLine,
    prologue,
    callerTurns: lines
      .filter((line) => line.role === "user")
      .slice(-32)
      .map((line) => line.text),
    handoff: storyHandoff(candidate, previousSpeech),
    waiting: storyWaitingLines(waiting, previousSpeech),
    ...(wonder.thing ? { wonder } : {}),
    ...(listener?.trim() ? { listener: listener.trim().slice(0, 120) } : {}),
    ...(evening
      ? { evening: { interest: evening.interest?.slice(0, 300) ?? null } }
      : {}),
  });
}

// Server-created envelope in the existing private text field; original consent is retained.
// No client can supply authoritative briefs: the story route accepts a request id only.
export function encodeStoryRequest(brief: StoryBrief) {
  return JSON.stringify(
    storedRequestSchema.parse({
      kind: "sphere_story_brief",
      version: 1,
      confirmation: brief.request,
      brief,
    }),
  );
}

export function decodeStoryRequest(value: string): {
  confirmation: string;
  brief: StoryBrief | null;
} {
  if (!value.trim().startsWith("{")) return { confirmation: value, brief: null };
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error("Invalid stored story request");
  }
  const stored = storedRequestSchema.parse(parsed);
  if (stored.confirmation !== stored.brief.request)
    throw new Error("Inconsistent stored story request");
  return { confirmation: stored.confirmation, brief: stored.brief };
}
