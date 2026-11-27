import { lastingVoiceEvidence, type KnowledgeTag } from "./knowledge";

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
  if (fromVoice) {
    if (!lastingVoiceEvidence(quote)) return null;
    if (tag.category === "interest" && /не\s+хочу|давай\s+не\s+про|не\s+рассказывай/iu.test(quote))
      return null;
    if (
      /(?:в сказке|во сне|понарошку|как будто|представим|давай представ|я придумал)/iu.test(quote)
    )
      return null;
  }
  // The child's exact words are the proof; the saved name is the model's tidy title
  // only when every word of it comes from that proof and keeps its negation.
  // Otherwise the words themselves are kept, so extraction cannot turn a scooter
  // into a bicycle, a negation into ownership or a proposal into biography.
  const title = tidyTitle(tag.text);
  if (title && titleFromQuote(title, quote)) return { category: tag.category, text: title };
  // A lone word the model could not name from the child's own words («Морской»,
  // «Поехать») is an answer fragment, not a theme to tell stories about.
  if (fromVoice && tag.category === "interest" && words(quote).length < 2) return null;
  return { category: tag.category, text: quote };
}

const words = (text: string) =>
  text.toLocaleLowerCase("ru").replaceAll("ё", "е").match(/[\p{L}\d]+/gu) ?? [];

function tidyTitle(text: string) {
  const title = text.trim().replace(/[.!?…\s]+$/u, "");
  return title ? title.charAt(0).toLocaleUpperCase("ru") + title.slice(1) : "";
}

// Russian inflects word endings, so two forms of one word share all but the last letters.
function sameWord(a: string, b: string) {
  if (a === b) return true;
  const short = Math.min(a.length, b.length);
  const long = Math.max(a.length, b.length);
  let shared = 0;
  while (shared < short && a[shared] === b[shared]) shared++;
  const needed = short <= 3 ? short : short <= 5 ? short - 1 : short - 2;
  return shared >= needed && long - shared <= 3;
}

const NEGATION = /^(?:не|нет|нету|ни|никогда|никто|ничего|без)$/u;

/** True when the title only reshapes the quoted words and says nothing they do not. */
export function titleFromQuote(title: string, quote: string) {
  const said = words(quote);
  const named = words(title);
  if (!named.length) return false;
  if (named.some((w) => NEGATION.test(w)) !== said.some((w) => NEGATION.test(w))) return false;
  return named.every((w) => said.some((s) => (w.length < 3 ? w === s : sameWord(w, s))));
}
