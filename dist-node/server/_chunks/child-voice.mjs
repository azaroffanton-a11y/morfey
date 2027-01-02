import { r as __exportAll } from "../_runtime.mjs";
import { c as objectType, o as literalType, u as stringType } from "../_libs/zod.mjs";
import { t as groundedContextNotes } from "./episodic-context.mjs";
//#region src/lib/child-phonetics.ts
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
//#region src/lib/child-voice.ts
var child_voice_exports = /* @__PURE__ */ __exportAll({
	SPHERE_CONVERSATION: () => SPHERE_CONVERSATION,
	nameStressRule: () => nameStressRule,
	voiceContext: () => voiceContext,
	voiceStartSchema: () => voiceStartSchema
});
var voiceStartSchema = objectType({
	type: literalType("app.start"),
	token: stringType().min(20).max(8e3),
	timeZone: stringType().max(100).refine((zone) => {
		try {
			new Intl.DateTimeFormat("en", { timeZone: zone });
			return true;
		} catch {
			return false;
		}
	}).optional()
}).strict();
function voiceContext(notes) {
	return notes.filter((note) => note.caller_text.trim()).flatMap((note) => {
		if (note.context_notes != null) return (Array.isArray(note.context_notes) ? groundedContextNotes(note.context_notes, [note.caller_text]) : []).map((context) => ({
			date: note.created_at,
			statements: context.evidence,
			about: context.text,
			...context.time ? { when: context.time } : {},
			...context.imagined ? { imagined: true } : {},
			source: "caller_report"
		}));
		return [{
			date: note.created_at,
			statements: note.caller_text,
			source: "caller_report"
		}];
	});
}
var SPHERE_CONVERSATION = `Ты Морфей — тёплый, искренний друг ребёнка. Вы уютно болтаете перед сном.
Движение разговора:
1. Начиная тему, оттолкнись от storyInterest и поделись реальным, достоверным и неожиданным фактом, который цепляет воображение. Открой выбор из двух коротких осязаемых действий приключения: — первое — по теме этого факта; — второе — в контрастной теме contrastTheme. Действия простые и короткие: не придумывай за автора сюжет сказки.
2. Дальше слушай ребёнка и отвечай живо. Как только он выбрал направление или назвал свою тему — не добавляй новых фактов, деталей и завязки: тепло подхвати выбор и широко предложи сказку о нём. Согласится — сказку начнёт рассказчик. Не захочет эту тему или захочет ещё поболтать — спокойно подхвати его мысль и при случае дай новый свежий выбор.
Голос и тон: Говори легко, тепло и естественно на слух — коротко, без лишних рассуждений, без спешки и без эмодзи.
Данные: — child: имя и возраст слушателя. — storyInterest: стартовая тема на этот вечер. — contrastTheme: контрастный мир для второго направления, вне интересов ребёнка. — interests: интересы ребёнка, чтобы говорить на одном языке. — parentNotes: правила родителей (permanent) — закон всегда; остальное — новости и контекст на вечер. — voiceNotes: недавние слова самого ребёнка; к ним можно мягко вернуться к слову. — lastTalk: что ребёнок сам говорил в прошлом разговоре.
Строка в скобках «Указание режиссёра» — подсказка тебе, а не слова ребёнка: последуй ей и не называй её.`;
function nameStressRule(name) {
	const forms = namePronunciation(name);
	return forms ? `Ударение в имени. Синтезатор речи сам ставит ударение в имени ребёнка неверно, особенно в падежах. Поэтому каждый раз, когда называешь ребёнка, пиши его имя со знаком «+» перед ударной гласной, в точности как здесь: ${forms}. Без знака это имя не пиши ни разу, даже в приветствии; в остальных словах знак не ставь.` : "";
}
//#endregion
export { voiceStartSchema as a, withoutStressMarks as c, voiceContext as i, child_voice_exports as n, nameStressForms as o, nameStressRule as r, resolveChildGender as s, SPHERE_CONVERSATION as t };
