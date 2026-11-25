// Spoken provider text only; never overwrite original transcripts or story prose.
export function cleanSpeechHesitations(text: string) {
  return text
    .replace(
      /(^|[^\p{L}\p{N}])(?:м(?:[\s\p{Pd}]*м)+|хм(?:[\s\p{Pd}]*м)*|э(?:[\s\p{Pd}]*э)+)(?=$|[^\p{L}\p{N}])(?:[.…,!;:]*)\s*/giu,
      "$1",
    )
    .trim();
}
