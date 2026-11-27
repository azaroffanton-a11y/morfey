// Spoken provider text only; never overwrite original transcripts or story prose.
const hum =
  /(^|[^\p{L}\p{N}])(?:м(?:[\s\p{Pd}]*м)+|хм(?:[\s\p{Pd}]*м)*|э(?:[\s\p{Pd}]*э)+|у[\s\p{Pd}]*гу|мгм|ага(?:[\s\p{Pd}]*а)+)(?=$|[^\p{L}\p{N}])(?:[.…,!;:]*)\s*/giu;
// Empty exclamations that open a sentence. A bare «о» is also a preposition, so it is
// removed only before punctuation or a few exclamatory words.
const exclamation = "ого+|огу+|ох|ой|ух\\s+ты|ух|ах|вау|ага|угу";
const opener = new RegExp(
  `(^|[.!?…]\\s+)(?:(?:${exclamation})(?:\\s*[,.!…—–-]+\\s*|\\s+)|о+(?:\\s*[,!…]+\\s*|\\s+(?=(?:да|как|вот|какой|какая|какое|какие)[\\s,!])))(\\p{L})`,
  "giu",
);
const lone = new RegExp(`(^|[.!?…]\\s+)(?:${exclamation}|о+)\\s*[.!…]+(?=\\s|$)\\s*`, "giu");

export function cleanSpeechHesitations(text: string) {
  return text
    .replace(hum, "$1")
    .replace(lone, "$1")
    .replace(
      opener,
      (_match: string, lead: string, letter: string) => `${lead}${letter.toLocaleUpperCase("ru")}`,
    )
    .trim();
}
