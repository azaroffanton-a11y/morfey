import { prepareStoryBrief } from "@/lib/story-brief";
import { latestCallerRequest, type DialogueLine, type StoryIntent } from "@/lib/sphere-story";

// Tests supply the semantic verdict explicitly; this is not a language classifier.
export function confirmedBrief(
  lines: DialogueLine[],
  candidate: string,
  waiting: string[] = [],
  previous: string[] = [],
  offerTurns: number[] = [],
  intent: StoryIntent["intent"] = "prepare",
) {
  return prepareStoryBrief(lines, candidate, waiting, previous, {
    intent,
    ripe: false,
    confirmation: latestCallerRequest(lines).text,
    offerTurns,
    handoff: candidate,
    waiting,
    wonder: { thing: "", move: "", effect: "", limit: "" },
  });
}
