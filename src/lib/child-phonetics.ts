// How a child's name sounds and agrees in Russian. SpeechKit marks stress with "+" before
// the stressed vowel; left to itself it shifts the stress of declined names to the ending
// («Антоши́»). A Russian given name keeps its nominative stress in every case, so one
// known stress per name is enough to mark all of its forms.
//
// The lexicon is language data, not a list of customers: full names with their everyday
// short forms. A name it does not hold is marked only when its stress is certain from
// spelling (ё, or a single vowel); otherwise the synthesizer's own reading is kept.
// The marks are provider-only directing and are never stored in prose or transcripts.

export type ChildGender = "male" | "female";

// "+" precedes the stressed vowel; ё is always stressed and needs no mark. After "/"
// comes the stem of the other cases when a vowel drops out; a trailing "+" on it means
// the stress moves to the ending there.
const MALE = [
  "Алекс+андр С+аша С+ашка С+аня Ш+ура",
  "Алекс+ей Лёша Алёша",
  "Анат+олий Т+оля",
  "Андр+ей Андр+юша",
  "Ант+он Ант+оша Ант+ошка Т+оша",
  "Арк+адий",
  "Арс+ений С+еня",
  "Артём Тёма",
  "Арт+ур",
  "Богд+ан",
  "Бор+ис Б+оря",
  "Вад+им В+адик",
  "Валент+ин В+аля",
  "Вал+ерий Вал+ера",
  "Вас+илий В+ася",
  "В+иктор В+итя",
  "Вит+алий Вит+алик",
  "Влад+имир Вол+одя В+ова",
  "Владисл+ав Вл+ад Вл+адик",
  "Вс+еволод С+ева",
  "Вячесл+ав Сл+ава",
  "Ге+оргий Г+оша",
  "Г+ерман",
  "Глеб",
  "Григ+орий Гр+иша",
  "Дав+ид",
  "Дам+ир",
  "Дани+ил Дан+ила Д+аня",
  "Дем+ид",
  "Ден+ис",
  "Дм+итрий Д+има М+итя",
  "Евг+ений Ж+еня",
  "Ег+ор",
  "Елис+ей",
  "Зах+ар",
  "Ив+ан В+аня Ван+юша",
  "+Игорь",
  "Иль+я Иль+юша",
  "Кир+илл Кир+юша",
  "Констант+ин К+остя",
  "Лев/Льв+ Лёва",
  "Леон+ид Лёня",
  "Лук+а",
  "Мак+ар",
  "Макс+им Макс",
  "Мар+ат",
  "Марк",
  "Матв+ей",
  "Мир+он",
  "Миха+ил М+иша М+ишка",
  "Наз+ар",
  "Ник+ита",
  "Никол+ай К+оля",
  "Ол+ег",
  "П+авел/П+авл П+аша",
  "Пётр/Петр+ П+етя",
  "Плат+он",
  "Род+ион",
  "Ром+ан Р+ома",
  "Русл+ан",
  "С+авва",
  "Сав+елий",
  "Святосл+ав",
  "Семён Сёма",
  "Серг+ей Серёжа",
  "Станисл+ав Стас",
  "Степ+ан Стёпа",
  "Тимоф+ей Т+има",
  "Тим+ур",
  "Т+ихон",
  "Фёдор Ф+едя",
  "Фил+ипп",
  "Эду+ард +Эдик",
  "+Эрик",
  "+Юрий +Юра",
  "+Яков +Яша",
  "Яросл+ав Яр+ик",
] as const;

const FEMALE = [
  "Аг+ата",
  "Адел+ина",
  "Алекс+андра С+аша С+ашка Ш+ура",
  "Алёна",
  "Ал+иса",
  "Ал+ина",
  "+Алла",
  "Ам+елия",
  "Ам+ина",
  "Анастас+ия Н+астя Наст+юша",
  "+Анна +Аня Ан+юта",
  "Анф+иса",
  "Ар+ина Ар+иша",
  "Вал+ерия Л+ера",
  "Валент+ина В+аля",
  "Варв+ара В+аря",
  "Васил+иса В+ася",
  "В+ера",
  "Верон+ика Н+ика",
  "Викт+ория В+ика",
  "Гал+ина Г+аля",
  "Д+арья Д+аша",
  "Ди+ана",
  "+Ева",
  "Евг+ения Ж+еня",
  "Екатер+ина К+атя Кат+юша",
  "Ел+ена Л+ена",
  "Елизав+ета Л+иза",
  "Ес+ения",
  "Зл+ата",
  "З+оя",
  "Ир+ина +Ира",
  "Кар+ина",
  "К+ира",
  "Кс+ения Кс+юша",
  "Лар+иса Л+ара",
  "Л+идия Л+ида",
  "Л+илия Л+иля",
  "Люб+овь Л+юба",
  "Людм+ила Л+юда",
  "М+айя",
  "Маргар+ита Р+ита",
  "Мар+ина",
  "Мар+ия М+аша Мар+уся",
  "Мил+ана",
  "М+ила",
  "М+ира",
  "Миросл+ава",
  "Над+ежда Н+адя",
  "Нат+алья Нат+алия Нат+аша",
  "Н+ина",
  "+Ольга +Оля",
  "Пол+ина П+оля",
  "Саб+ина",
  "Светл+ана Св+ета",
  "Соф+ия С+офья С+оня",
  "Стеф+ания",
  "Та+исия Т+ася",
  "Там+ара",
  "Тать+яна Т+аня",
  "Уль+яна +Уля",
  "Эм+илия",
  "+Юлия +Юля",
  "+Яна",
] as const;

const VOWELS = "аеёиоуыэюя";
const isVowel = (letter: string | undefined) => letter !== undefined && VOWELS.includes(letter);
const lower = (text: string) => text.toLocaleLowerCase("ru");
// Profiles are often typed without ё: names are matched with ё and е alike.
const key = (text: string) => lower(text).replace(/ё/gu, "е");

type Name = {
  // Lowercase spelling without marks.
  word: string;
  // Index of the stressed vowel in `word`.
  stress: number;
  // Stem of the other cases when it differs from the nominative (Павел → Павл-).
  stem?: string;
  // The stress moves to the ending in the other cases (Лев → Льва́).
  endings?: true;
};
type Family = { gender: ChildGender; names: Name[] };

// A name written with its mark: the "+" position, else ё, else the only vowel.
function stressOf(marked: string) {
  const plus = marked.indexOf("+");
  if (plus >= 0) return plus;
  const yo = marked.indexOf("ё");
  if (yo >= 0) return yo;
  const vowels = [...marked].flatMap((letter, index) => (isVowel(letter) ? [index] : []));
  return vowels.length === 1 ? (vowels[0] ?? -1) : -1;
}

function parseName(entry: string): Name | null {
  const [nominative = "", oblique] = lower(entry).split("/");
  const stress = stressOf(nominative);
  if (stress < 0) return null;
  const word = nominative.replace("+", "");
  if (oblique === undefined) return { word, stress };
  const endings = oblique.endsWith("+");
  return {
    word,
    stress,
    stem: oblique.replace(/\+/gu, ""),
    ...(endings ? { endings: true as const } : {}),
  };
}

const families: Family[] = [
  ...MALE.map((line) => ({ gender: "male" as const, line })),
  ...FEMALE.map((line) => ({ gender: "female" as const, line })),
].map(({ gender, line }) => ({
  gender,
  names: line.split(" ").flatMap((entry) => parseName(entry) ?? []),
}));

// The given name as typed in the profile: its first word, letters only.
const givenName = (name: string) => /[А-Яа-яЁё]+/u.exec(name.trim())?.[0] ?? "";

function familiesOf(name: string) {
  const wanted = key(givenName(name));
  return wanted
    ? families.filter((family) => family.names.some((entry) => key(entry.word) === wanted))
    : [];
}

// Grammatical gender for agreement («заметил» / «заметила»). A short form shared by a
// boy's and a girl's name (Саша, Женя) stays undecided rather than guessed; a name the
// lexicon does not hold follows the regular endings of Russian given names.
export function resolveChildGender(name: string): ChildGender | null {
  const genders = new Set(familiesOf(name).map((family) => family.gender));
  if (genders.size === 1) return [...genders][0] ?? null;
  if (genders.size > 1) return null;
  const word = lower(givenName(name));
  if (!word) return null;
  const last = word.at(-1);
  if (last === "а" || last === "я") return "female";
  return last !== undefined && !isVowel(last) && last !== "ь" ? "male" : null;
}

const HUSHING = "жшщчц";
const NO_Y = "гкхжшщч";

// Every case form of one name as [stem, ending] pairs; the nominative has no pair.
function caseEndings(name: Name, gender: ChildGender | null): { stem: string; endings: string[] } {
  const { word } = name;
  const last = word.at(-1) ?? "";
  const body = word.slice(0, -1);
  const before = body.at(-1) ?? "";
  const endStressed = name.stress === word.length - 1;
  if (last === "а")
    return {
      stem: body,
      endings: [
        NO_Y.includes(before) ? "и" : "ы",
        "е",
        "у",
        HUSHING.includes(before) && !endStressed ? "ей" : "ой",
      ],
    };
  if (last === "я")
    return {
      stem: body,
      endings:
        before === "и" ? ["и", "ю", "ей"] : ["и", "е", "ю", endStressed ? "ёй" : "ей"],
    };
  if (last === "й")
    return { stem: body, endings: before === "и" ? ["я", "ю", "ем", "и"] : ["я", "ю", "ем", "е"] };
  if (last === "ь")
    return gender === "female"
      ? { stem: body, endings: ["и", "ью"] }
      : { stem: body, endings: ["я", "ю", "ем", "е"] };
  // A consonant: declined for a boy's name only (Николь stays as it is).
  if (!isVowel(last) && gender !== "female")
    return { stem: name.stem ?? word, endings: ["а", "у", "ом", "е"] };
  return { stem: word, endings: [] };
}

const mark = (word: string, at: number) =>
  word[at] === "ё" ? word : `${word.slice(0, at)}+${word.slice(at)}`;

function formsOf(name: Name, gender: ChildGender | null) {
  const forms = new Map<string, string>([[name.word, mark(name.word, name.stress)]]);
  const { stem, endings } = caseEndings(name, gender);
  // A stressed final vowel (Илья́, Лука́) or a marked stem keeps the stress on the ending.
  const onEnding = name.endings === true || name.stress >= stem.length;
  for (const ending of endings) {
    // Пётр → Петра́: the stem's ё is no longer stressed.
    const base = onEnding ? stem.replace(/ё/gu, "е") : stem;
    const form = base + ending;
    forms.set(form, onEnding ? mark(form, base.length) : mark(form, name.stress));
  }
  // The spoken address without its ending («Антош», «Наташ»): the stress stays put.
  const last = name.word.at(-1);
  const before = stem.at(-1);
  if (!onEnding && (last === "а" || last === "я") && before !== "и") {
    const address =
      last === "а" ? stem : isVowel(before) ? `${stem}й` : before === "ь" ? stem : `${stem}ь`;
    if ([...address].filter(isVowel).length > 1) forms.set(address, mark(address, name.stress));
  }
  return forms;
}

// Lowercase spelling → the same word with its stress mark, for the child's name, its
// everyday short forms and all their cases. Empty when the stress is not certain.
export function nameStressForms(name: string): Map<string, string> {
  const matched = familiesOf(name);
  const forms = new Map<string, string>();
  if (matched.length) {
    for (const family of matched)
      for (const entry of family.names)
        for (const [plain, marked] of formsOf(entry, family.gender)) forms.set(plain, marked);
    return forms;
  }
  const own = parseName(givenName(name));
  return own ? formsOf(own, resolveChildGender(name)) : forms;
}

const capital = (word: string) => {
  const at = word.startsWith("+") ? 1 : 0;
  return word.slice(0, at) + word.slice(at, at + 1).toLocaleUpperCase("ru") + word.slice(at + 1);
};

// The live voice sees only the profile's name and its cases, never family aliases.
// SpeechKit's nameStressForms deliberately retains the whole family for existing prose.
export function namePronunciation(name: string) {
  const wanted = key(givenName(name));
  const matched = familiesOf(name);
  const forms = new Set<string>();
  for (const family of matched)
    for (const entry of family.names)
      if (key(entry.word) === wanted)
        for (const form of formsOf(entry, family.gender).values()) forms.add(form);
  if (!matched.length) {
    const own = parseName(givenName(name));
    if (own)
      for (const form of formsOf(own, resolveChildGender(name)).values()) forms.add(form);
  }
  return forms.size ? [...forms].map(capital).join(", ") : null;
}

// Stress marks belong to the synthesizer only: what is stored and shown stays plain.
export const withoutStressMarks = (text: string) => text.replace(/\+/gu, "");
