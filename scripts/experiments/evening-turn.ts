import { storyConfirmation, type DialogueLine, type StoryIntent } from "../../src/lib/sphere-story";

// Typed test turns must not buy a voice answer that will never be heard.
export async function eveningTurn<T>(
  lines: DialogueLine[],
  assess: () => Promise<StoryIntent>,
  respond: () => Promise<T>,
): Promise<{ decision: StoryIntent; answer: T | null }> {
  const decision = await assess();
  if (storyConfirmation(lines, decision)) return { decision, answer: null };
  return { decision, answer: await respond() };
}