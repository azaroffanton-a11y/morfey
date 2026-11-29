import type { KnowledgeTag } from "./knowledge";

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
  _fromVoice: boolean,
): { category: KnowledgeTag["category"]; text: string } | null {
  const quote = tag.evidence?.trim();
  if (!quote || quote.length > 300 || !sources.some((source) => source.includes(quote)))
    return null;
  // The child's exact words are the proof; the saved name is the model's tidy title
  // only when every word of it comes from that proof and keeps its negation.
  // Semantics (event, lasting detail or fiction) are decided by extraction, not word lists.
  // A rejected title is never replaced with a narrative quote in either category.
  const title = tidyTitle(tag.text);
  if (title && titleFromQuote(title, quote)) return { category: tag.category, text: title };
  return null;
}

const words = (text: string) =>
  text
    .toLocaleLowerCase("ru")
    .replaceAll("ё", "е")
    .match(/[\p{L}\d]+/gu) ?? [];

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
  // Adjective and case endings replace up to two letters (пятый — пятом).
  const needed = short <= 3 ? short : short === 4 ? 3 : short - 2;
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
