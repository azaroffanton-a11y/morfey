// TTS-only, conservative forms. Ambiguous все/узнает/воды are deliberately absent.
// Never persist these pronunciation hints in prose, transcripts or sound anchors.
const yoForms: Record<string, string> = {
  еще: "ещё",
  звезд: "звёзд",
  звезды: "звёзды",
  звездами: "звёздами",
  темный: "тёмный",
  темная: "тёмная",
  темное: "тёмное",
  темные: "тёмные",
  темном: "тёмном",
  самолет: "самолёт",
  самолета: "самолёта",
  огонек: "огонёк",
  пошел: "пошёл",
  нашел: "нашёл",
  пришел: "пришёл",
  ребенок: "ребёнок",
  ребенка: "ребёнка",
  березы: "берёзы",
};
const stresses: Record<string, string> = {
  своих: "сво+их",
  красивее: "крас+ивее",
  позвонил: "позвон+ил",
  позвонит: "позвон+ит",
  морзе: "м+орзе",
  щелк: "щёлк",
  приемник: "приёмник",
  приемника: "приёмника",
  шестеренки: "шестерёнки",
  шестеренка: "шестерёнка",
};

// `names` — the listening child's own name in all its forms (child-phonetics): applied
// only to a capitalised word, so a common noun spelled like a name is left alone.
export function speechPronunciation(text: string, names?: ReadonlyMap<string, string>) {
  return text.replace(/[А-Яа-яЁё]+/gu, (word, offset: number) => {
    // Existing authored hints remain intact; a lowercase dictionary must not
    // override a fictional name merely because its spelling resembles a noun.
    if (text[offset - 1] === "+" || text[offset + word.length] === "+") return word;
    const lower = word.toLocaleLowerCase("ru");
    const capitalised = word[0] !== lower[0];
    const replacement =
      (capitalised ? names?.get(lower) : undefined) ?? yoForms[lower] ?? stresses[lower];
    if (!replacement) return word;
    if (word === word.toLocaleUpperCase("ru")) return replacement.toLocaleUpperCase("ru");
    if (!capitalised) return replacement;
    // The capital is the first letter, which a leading stress mark precedes («+Оля»).
    const at = replacement.startsWith("+") ? 1 : 0;
    return (
      replacement.slice(0, at) +
      replacement.slice(at, at + 1).toLocaleUpperCase("ru") +
      replacement.slice(at + 1)
    );
  });
}
