import type { KnowledgeTag } from "./knowledge";

export function callerEvidence(input: string) {
  // This fallback serves labelled legacy callers; production passes separate provider turns.
  if (!/(?:^|\n)(?:Ребёнок|Морфей|Сфера):/u.test(input)) return [input];
  return [...input.matchAll(/(?:^|\n)Ребёнок:\s*([\s\S]*?)(?=\n(?:Ребёнок|Морфей|Сфера):|$)/gu)].map(
    (match) => match[1] ?? "",
  );
}

// One caller turn and the Sphere line it answered.
export type Exchange = { asked: string; said: string };

export function dialogueExchanges(lines: { role: "user" | "assistant"; text: string }[]) {
  const exchanges: Exchange[] = [];
  let asked = "";
  let said = "";
  const close = () => {
    if (asked.trim() && said.trim()) exchanges.push({ asked, said });
  };
  for (const line of lines) {
    if (line.role === "user") said += line.text;
    else {
      if (said) {
        close();
        asked = "";
        said = "";
      }
      asked += line.text;
    }
  }
  close();
  return exchanges;
}

export function groundedKnowledgeTag(
  tag: {
    category: KnowledgeTag["category"];
    text: string;
    evidence?: string | undefined;
    asked?: string | undefined;
  },
  sources: string[],
  _fromVoice: boolean,
  exchanges: Exchange[] = [],
): { category: KnowledgeTag["category"]; text: string } | null {
  const quote = tag.evidence?.trim();
  if (!quote || quote.length > 300) return null;
  const directEvidence =
    sources.some((source) => source.includes(quote)) || sources.join(" ").includes(quote);
  if (!directEvidence) return null;
  const title = tidyTitle(tag.text);
  if (!title || title.length > TITLE_LIMIT) return null;
  // An interest is a theme: the extraction model names it by meaning and may generalise
  // (several aircraft the child listed are «Авиация»). A fact asserts something about
  // the child's real life, so its name must consist of the proof's own words and keep
  // its negation: biography is never widened beyond what was said.
  if (tag.category === "interest" || titleFromQuote(title, quote))
    return { category: tag.category, text: title };
  // The child confirmed the Sphere's direct question: the question's words may name the
  // fact, but only for the very turn that answered it, and the child's own negation holds.
  const asked = tag.asked?.trim();
  if (
    asked &&
    asked.length <= 300 &&
    exchanges.some((turn) => turn.said.includes(quote) && turn.asked.includes(asked)) &&
    titleFromQuote(title, quote, asked)
  )
    return { category: tag.category, text: title };
  return null;
}

// A saved name is a short title, never the narrated quote itself.
const TITLE_LIMIT = 80;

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

// One-syllable grammar words change shape with the sound that follows (с — со, в — во,
// о — об — обо) and short nouns take a one-letter ending: neither says anything new.
function sameShortWord(a: string, b: string) {
  if (a === b) return true;
  if (/\d/u.test(a + b)) return false;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return long.length <= 3 && long.startsWith(short);
}

const NEGATION = /^(?:не|нет|нету|ни|никогда|никто|ничего|без)$/u;

/** True when the title only reshapes the quoted words and says nothing they do not. */
export function titleFromQuote(title: string, quote: string, asked = "") {
  const said = words(quote);
  const named = words(title);
  if (!named.length) return false;
  // Negation is always the child's own: the question never supplies or removes it.
  if (named.some((w) => NEGATION.test(w)) !== said.some((w) => NEGATION.test(w))) return false;
  const available = [...said, ...words(asked)];
  return named.every((w) =>
    available.some((s) => (w.length < 3 ? sameShortWord(w, s) : sameWord(w, s))),
  );
}
