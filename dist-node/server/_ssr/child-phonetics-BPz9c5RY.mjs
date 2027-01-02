//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/child-phonetics-BPz9c5RY.js
var MALE = [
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
	"Яросл+ав Яр+ик"
];
var FEMALE = [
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
	"+Яна"
];
var VOWELS = "аеёиоуыэюя";
var isVowel = (letter) => letter !== void 0 && VOWELS.includes(letter);
var lower = (text) => text.toLocaleLowerCase("ru");
var key = (text) => lower(text).replace(/ё/gu, "е");
function stressOf(marked) {
	const plus = marked.indexOf("+");
	if (plus >= 0) return plus;
	const yo = marked.indexOf("ё");
	if (yo >= 0) return yo;
	const vowels = [...marked].flatMap((letter, index) => isVowel(letter) ? [index] : []);
	return vowels.length === 1 ? vowels[0] ?? -1 : -1;
}
function parseName(entry) {
	const [nominative = "", oblique] = lower(entry).split("/");
	const stress = stressOf(nominative);
	if (stress < 0) return null;
	const word = nominative.replace("+", "");
	if (oblique === void 0) return {
		word,
		stress
	};
	const endings = oblique.endsWith("+");
	return {
		word,
		stress,
		stem: oblique.replace(/\+/gu, ""),
		...endings ? { endings: true } : {}
	};
}
var families = [...MALE.map((line) => ({
	gender: "male",
	line
})), ...FEMALE.map((line) => ({
	gender: "female",
	line
}))].map(({ gender, line }) => ({
	gender,
	names: line.split(" ").flatMap((entry) => parseName(entry) ?? [])
}));
var givenName = (name) => /[А-Яа-яЁё]+/u.exec(name.trim())?.[0] ?? "";
function familiesOf(name) {
	const wanted = key(givenName(name));
	return wanted ? families.filter((family) => family.names.some((entry) => key(entry.word) === wanted)) : [];
}
function resolveChildGender(name) {
	const genders = new Set(familiesOf(name).map((family) => family.gender));
	if (genders.size === 1) return [...genders][0] ?? null;
	if (genders.size > 1) return null;
	const word = lower(givenName(name));
	if (!word) return null;
	const last = word.at(-1);
	if (last === "а" || last === "я") return "female";
	return last !== void 0 && !isVowel(last) && last !== "ь" ? "male" : null;
}
var HUSHING = "жшщчц";
var NO_Y = "гкхжшщч";
function caseEndings(name, gender) {
	const { word } = name;
	const last = word.at(-1) ?? "";
	const body = word.slice(0, -1);
	const before = body.at(-1) ?? "";
	const endStressed = name.stress === word.length - 1;
	if (last === "а") return {
		stem: body,
		endings: [
			NO_Y.includes(before) ? "и" : "ы",
			"е",
			"у",
			HUSHING.includes(before) && !endStressed ? "ей" : "ой"
		]
	};
	if (last === "я") return {
		stem: body,
		endings: before === "и" ? [
			"и",
			"ю",
			"ей"
		] : [
			"и",
			"е",
			"ю",
			endStressed ? "ёй" : "ей"
		]
	};
	if (last === "й") return {
		stem: body,
		endings: before === "и" ? [
			"я",
			"ю",
			"ем",
			"и"
		] : [
			"я",
			"ю",
			"ем",
			"е"
		]
	};
	if (last === "ь") return gender === "female" ? {
		stem: body,
		endings: ["и", "ью"]
	} : {
		stem: body,
		endings: [
			"я",
			"ю",
			"ем",
			"е"
		]
	};
	if (!isVowel(last) && gender !== "female") return {
		stem: name.stem ?? word,
		endings: [
			"а",
			"у",
			"ом",
			"е"
		]
	};
	return {
		stem: word,
		endings: []
	};
}
var mark = (word, at) => word[at] === "ё" ? word : `${word.slice(0, at)}+${word.slice(at)}`;
function formsOf(name, gender) {
	const forms = /* @__PURE__ */ new Map([[name.word, mark(name.word, name.stress)]]);
	const { stem, endings } = caseEndings(name, gender);
	const onEnding = name.endings === true || name.stress >= stem.length;
	for (const ending of endings) {
		const base = onEnding ? stem.replace(/ё/gu, "е") : stem;
		const form = base + ending;
		forms.set(form, onEnding ? mark(form, base.length) : mark(form, name.stress));
	}
	const last = name.word.at(-1);
	const before = stem.at(-1);
	if (!onEnding && (last === "а" || last === "я") && before !== "и") {
		const address = last === "а" ? stem : isVowel(before) ? `${stem}й` : before === "ь" ? stem : `${stem}ь`;
		if ([...address].filter(isVowel).length > 1) forms.set(address, mark(address, name.stress));
	}
	return forms;
}
function nameStressForms(name) {
	const matched = familiesOf(name);
	const forms = /* @__PURE__ */ new Map();
	if (matched.length) {
		for (const family of matched) for (const entry of family.names) for (const [plain, marked] of formsOf(entry, family.gender)) forms.set(plain, marked);
		return forms;
	}
	const own = parseName(givenName(name));
	return own ? formsOf(own, resolveChildGender(name)) : forms;
}
var capital = (word) => {
	const at = word.startsWith("+") ? 1 : 0;
	return word.slice(0, at) + word.slice(at, at + 1).toLocaleUpperCase("ru") + word.slice(at + 1);
};
function namePronunciation(name) {
	const wanted = key(givenName(name));
	const matched = familiesOf(name);
	const forms = /* @__PURE__ */ new Set();
	for (const family of matched) for (const entry of family.names) if (key(entry.word) === wanted) for (const form of formsOf(entry, family.gender).values()) forms.add(form);
	if (!matched.length) {
		const own = parseName(givenName(name));
		if (own) for (const form of formsOf(own, resolveChildGender(name)).values()) forms.add(form);
	}
	return forms.size ? [...forms].map(capital).join(", ") : null;
}
var withoutStressMarks = (text) => text.replace(/\+/gu, "");
//#endregion
export { withoutStressMarks as i, nameStressForms as n, resolveChildGender as r, namePronunciation as t };
