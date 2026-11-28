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

export function speechPronunciation(text: string) {
  return text.replace(/[А-Яа-яЁё]+/gu, (word, offset: number) => {
    // Existing authored hints remain intact; a lowercase dictionary must not
    // override a fictional name merely because its spelling resembles a noun.
    if (text[offset - 1] === "+" || text[offset + word.length] === "+") return word;
    const lower = word.toLocaleLowerCase("ru");
    const replacement = yoForms[lower] ?? stresses[lower];
    if (!replacement) return word;
    if (word === word.toLocaleUpperCase("ru")) return replacement.toLocaleUpperCase("ru");
    return word[0] === word[0]?.toLocaleUpperCase("ru")
      ? replacement.slice(0, 1).toLocaleUpperCase("ru") + replacement.slice(1)
      : replacement;
  });
}
