import { r as __exportAll } from "../_runtime.mjs";
import { c as objectType, o as literalType, u as stringType } from "../_libs/zod.mjs";
import { t as __exportAll$1 } from "./rolldown-runtime-D7D4PA-g.mjs";
import { t as groundedContextNotes } from "./episodic-context-DN10aM7-.mjs";
import { t as namePronunciation } from "./child-phonetics-BPz9c5RY.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/child-voice-DN_u2k9D.js
var child_voice_DN_u2k9D_exports = /* @__PURE__ */ __exportAll({
	a: () => voiceStartSchema,
	i: () => voiceContext,
	n: () => child_voice_exports,
	r: () => nameStressRule,
	t: () => SPHERE_CONVERSATION
});
var child_voice_exports = /* @__PURE__ */ __exportAll$1({
	SPHERE_CONVERSATION: () => SPHERE_CONVERSATION,
	VOICE_CONTEXT_RULES: () => VOICE_CONTEXT_RULES,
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
var VOICE_CONTEXT_RULES = `Слова из voiceNotes — исходные реплики ребёнка или присутствующего взрослого, а не доказанная биография; about — краткое название эпизода, составленное памятью из этих слов. Запись с imagined: true — собственная выдумка ребёнка (существо, умение, игра): это не событие его жизни, но ей можно радоваться как выдумке, а в сказке она может ожить. В остальных записях тоже возможны фантазия, игры и ошибки распознавания. Сведением о жизни ребёнка считай только явно реальное; неоднозначное фактом не становится. Более поздние исправления и запреты родителя выше любых этих реплик и профиля. Не считай свои предложения и сказки реальными событиями. Не собирай адрес, школу, контакты, пароли или другие чувствительные сведения.`;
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
export { voiceStartSchema as a, voiceContext as i, child_voice_DN_u2k9D_exports as n, nameStressRule as r, SPHERE_CONVERSATION as t };
