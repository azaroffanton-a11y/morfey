import { isChildTag, lastingVoiceEvidence, type KnowledgeTag } from "./knowledge";

export function callerEvidence(input: string) {
  // This fallback serves labelled legacy callers; production passes separate provider turns.
  if (!/(?:^|\n)(?:Ребёнок|Сфера):/u.test(input)) return [input];
  return [...input.matchAll(/(?:^|\n)Ребёнок:\s*([\s\S]*?)(?=\n(?:Ребёнок|Сфера):|$)/gu)].map(
    (match) => match[1] ?? "",
  );
}

export function groundedKnowledgeTag(
  tag: { category: KnowledgeTag["category"]; text: string; evidence?: string | undefined },
  sources: string[],
  fromVoice: boolean,
): { category: KnowledgeTag["category"]; text: string } | null {
  const quote = tag.evidence?.trim();
  if (!quote || quote.length > 300 || !sources.some((source) => source.includes(quote)))
    return null;
  if (fromVoice && isChildTag(tag)) {
    if (!lastingVoiceEvidence(quote)) return null;
    if (tag.category === "interest" && /не\s+хочу|давай\s+не\s+про|не\s+рассказывай/iu.test(quote))
      return null;
    if (
      /(?:в сказке|во сне|понарошку|как будто|представим|давай представ|я придумал)/iu.test(quote)
    )
      return null;
  }
  // Real-life facts remain exact caller/parent prose; extraction cannot turn a
  // scooter into a bicycle, a negation into ownership or a proposal into biography.
  return { category: tag.category, text: isChildTag(tag) ? quote : tag.text };
}
