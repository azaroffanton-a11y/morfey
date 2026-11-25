import { z } from "zod";
import {
  currentStoryChoice,
  latestCallerRequest,
  storyConfirmation,
  type DialogueLine,
} from "./sphere-story";
import { handoffOpeningImage, storyHandoff, type RecentVoiceDialogue } from "./child-conversation";

export const storyBriefSchema = z
  .object({
    source: z.literal("confirmed_dialogue"),
    request: z.string().trim().min(1).max(8000),
    acceptedOffer: z.string().max(8000),
    callerTurns: z.array(z.string().max(8000)).max(32),
    handoff: z.string().min(1).max(1600),
    openingImage: z.string().min(1).max(1600),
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
  history: RecentVoiceDialogue[],
  seed: string,
): StoryBrief {
  const { text, offer } = latestCallerRequest(lines);
  if (!storyConfirmation(lines, text)) throw new Error("Story needs current confirmation");
  // Only a bare acceptance adopts an offer; a direct request overrides previous topics.
  const acceptedOffer = /^(?:да|давай|хочу|ага|конечно|можно|готов|готова)[.!?,\s]*$/iu.test(
    text.trim(),
  )
    ? offer
    : "";
  const direction = acceptedOffer || currentStoryChoice(text);
  const handoff = storyHandoff(candidate, history, seed, direction);
  return storyBriefSchema.parse({
    source: "confirmed_dialogue",
    request: text,
    acceptedOffer,
    callerTurns: lines
      .filter((line) => line.role === "user")
      .slice(-32)
      .map((line) => line.text),
    handoff,
    openingImage: handoffOpeningImage(handoff, direction),
  });
}

// Server-created envelope in the existing private text field; original consent is retained.
// No client can supply authoritative briefs through startSphereStory's strict request schema.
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
  if (
    stored.confirmation !== stored.brief.request ||
    !stored.brief.handoff.includes(stored.brief.openingImage)
  )
    throw new Error("Inconsistent stored story request");
  return { confirmation: stored.confirmation, brief: stored.brief };
}
