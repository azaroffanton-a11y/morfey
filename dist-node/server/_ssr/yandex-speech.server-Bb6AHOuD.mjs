import { r as __exportAll } from "../_runtime.mjs";
import { c as objectType, f as unknownType, r as coerce, t as arrayType, u as stringType } from "../_libs/zod.mjs";
import { t as __exportAll$1 } from "./rolldown-runtime-D7D4PA-g.mjs";
import { n as nameStressForms } from "./child-phonetics-BPz9c5RY.mjs";
import { t as plainMorfeyText } from "./plain-text-B4CsEpkZ.mjs";
import { t as eveningLog } from "./evening-log.server-CPGLMv12.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/yandex-speech.server-Bb6AHOuD.js
var yandex_speech_server_Bb6AHOuD_exports = /* @__PURE__ */ __exportAll({
	a: () => synthesizeSphereSpeechTimed,
	c: () => SPHERE_SPEECH_ROLE,
	i: () => synthesizeSphereSpeech,
	l: () => effectBeats,
	n: () => YANDEX_SPHERE_VOICE,
	o: () => yandex_speech_server_exports,
	r: () => speechBase64,
	s: () => SPHERE_LIVE_SPEED,
	t: () => SpeechKitError
});
var yoForms = {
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
	березы: "берёзы"
};
var stresses = {
	своих: "сво+их",
	красивее: "крас+ивее",
	позвонил: "позвон+ил",
	позвонит: "позвон+ит",
	морзе: "м+орзе",
	щелк: "щёлк",
	приемник: "приёмник",
	приемника: "приёмника",
	шестеренки: "шестерёнки",
	шестеренка: "шестерёнка"
};
function speechPronunciation(text, names) {
	return text.replace(/[А-Яа-яЁё]+/gu, (word, offset) => {
		if (text[offset - 1] === "+" || text[offset + word.length] === "+") return word;
		const lower = word.toLocaleLowerCase("ru");
		const capitalised = word[0] !== lower[0];
		const replacement = (capitalised ? names?.get(lower) : void 0) ?? yoForms[lower] ?? stresses[lower];
		if (!replacement) return word;
		if (word === word.toLocaleUpperCase("ru")) return replacement.toLocaleUpperCase("ru");
		if (!capitalised) return replacement;
		const at = replacement.startsWith("+") ? 1 : 0;
		return replacement.slice(0, at) + replacement.slice(at, at + 1).toLocaleUpperCase("ru") + replacement.slice(at + 1);
	});
}
var NARRATION_VOICE = `Голос Морфея — тёплый, мягкий мужской голос сказочника, среднего-низкого регистра, без нарочитого баса. Говори на естественном русском языке с русским произношением и ударениями, без англоязычной манеры и растягивания гласных. Доверительная интонация, доброжелательная улыбка в голосе и лёгкое удивление при открытии. Различай вопрос, шутку и загадку; не читай всё с одной мелодией. Спокойный разговорный темп, короткие смысловые паузы, отчётливые окончания слов. Не шепчи, не добавляй слышимое дыхание, не сюсюкай и не изображай диктора. Даже в приключении избегай крика и резких скачков громкости. В разговоре и сказке ты один и тот же персонаж: сохраняй тембр и манеру, не объявляй переключение.`;
var SPHERE_DIALOGUE_SPEED = .88;
var SPHERE_LIVE_SPEED = .9;
var SPHERE_NARRATION_SPEED = .88;
var SPHERE_SETTLING_SPEED = .85;
var SPHERE_SPEECH_ROLE = "good";
var BEAT_BUDGET_MS = 7e3;
function effectBeats(cues) {
	return cues.flatMap((cue) => cue.when === "at" ? [] : [{
		anchor: cue.anchor,
		ms: cue.count && cue.count > 1 ? 250 + cue.count * 330 : 980
	}]);
}
var SENTENCE_BOUNDARY = /([.!?…]+[»”"]?)(\s+)(?=\S)/gu;
function sphereSpeechSpeed(narration, position) {
	if (!narration) return SPHERE_DIALOGUE_SPEED;
	return position && position.sceneCount >= 6 && position.scene >= position.sceneCount - 2 && position.scene < position.sceneCount ? SPHERE_SETTLING_SPEED : SPHERE_NARRATION_SPEED;
}
function sphereSpeechText(text, narration, position, beats, names) {
	const plain = plainMorfeyText(text).replace(/sil<\[\d+\]>|<\[(?:tiny|small|medium|large|huge|accented)\]>/gu, "").replace(/(?:\.{3,}|…)(?=[»”"]?(?:\s|$))/gu, ".").trim();
	const pronounced = speechPronunciation(plain, names);
	let budget = Math.min(12e3, Math.max(1500, plain.split(/\s+/u).length * 45));
	let beatBudget = BEAT_BUDGET_MS;
	const beatAt = /* @__PURE__ */ new Map();
	for (const beat of beats ?? []) {
		const at = plain.indexOf(beat.anchor);
		if (at < 0) continue;
		const index = plain.slice(0, at + beat.anchor.length).match(SENTENCE_BOUNDARY)?.length ?? 0;
		beatAt.set(index, Math.max(beatAt.get(index) ?? 0, Math.min(1600, Math.max(0, beat.ms))));
	}
	let boundaryIndex = -1;
	const expressive = pronounced.replace(SENTENCE_BOUNDARY, (boundary, punctuation, space, offset) => {
		boundaryIndex++;
		const prefix = pronounced.slice(0, offset + punctuation.length);
		const following = pronounced.slice(offset + boundary.length);
		if (/^—\s*[а-яё]/u.test(following) || /(?:^|\s)(?:[А-ЯЁ]|т|д|г|ул|им|стр|рис|др)\.$/u.test(prefix)) return boundary;
		const paragraph = /\n\s*\n/u.test(space) || /\n/u.test(space) && /^—/u.test(following);
		const ordinary = paragraph && /^—/u.test(following) ? 180 : paragraph ? 880 : /[!?]/u.test(punctuation) ? 450 : 340;
		const beat = beatAt.get(boundaryIndex) ?? 0;
		let pause = ordinary;
		if (beat > ordinary && beatBudget >= beat) {
			beatBudget -= beat;
			pause = beat;
		} else if (budget >= ordinary) budget -= ordinary;
		else return boundary;
		return `${punctuation}${space}sil<[${pause}]> `;
	}).replace(/(^|\n)([ \t]*—[ \t]+)/gu, (boundary, start, dash) => {
		if (!start || budget < 180) return boundary;
		budget -= 180;
		return `${start}sil<[180]> ${dash}`;
	}).replace(/([,;:]\s+)(?=(?:потому что|когда|словно|будто|но|а)\s)/giu, (boundary) => {
		if (budget < 140) return boundary;
		budget -= 140;
		return `${boundary}sil<[140]> `;
	});
	return expressive.length <= 5e3 ? expressive : pronounced.length <= 5e3 ? pronounced : plain;
}
`${NARRATION_VOICE}`;
var yandex_speech_server_exports = /* @__PURE__ */ __exportAll$1({
	SPEECH_LIMIT_MS: () => SPEECH_LIMIT_MS,
	SpeechKitError: () => SpeechKitError,
	YANDEX_SPHERE_VOICE: () => YANDEX_SPHERE_VOICE,
	speechBase64: () => speechBase64,
	speechKitRequest: () => speechKitRequest,
	synthesizeSphereSpeech: () => synthesizeSphereSpeech,
	synthesizeSphereSpeechTimed: () => synthesizeSphereSpeechTimed
});
var YANDEX_SPHERE_VOICE = "alexander";
var SpeechKitError = class extends Error {
	outcome;
	status;
	constructor(outcome, status) {
		super(status === 401 || status === 403 ? "Яндекс не разрешил озвучку. Родителю нужно проверить ключ и доступ SpeechKit." : status === 429 ? "Яндекс временно ограничил озвучку. Попробуйте позже." : "Не удалось получить голос Яндекса. Повторная платная озвучка не запускается автоматически.");
		this.outcome = outcome;
		this.status = status;
		this.name = "SpeechKitError";
	}
};
var frameSchema = objectType({
	result: objectType({
		audioChunk: objectType({ data: stringType() }).optional(),
		wordTimings: arrayType(objectType({
			word: stringType(),
			startMs: coerce.number(),
			lengthMs: coerce.number()
		})).optional().catch(void 0)
	}).optional(),
	error: unknownType().optional()
});
function speechKitRequest(text, narration, position, beats, childName) {
	return {
		text: sphereSpeechText(text, narration, position, beats, childName ? nameStressForms(childName) : void 0),
		hints: [
			{ voice: YANDEX_SPHERE_VOICE },
			{ role: SPHERE_SPEECH_ROLE },
			{ speed: sphereSpeechSpeed(narration, position) }
		],
		outputAudioSpec: { containerAudio: { containerAudioType: "MP3" } },
		loudnessNormalizationType: "LUFS",
		unsafeMode: true
	};
}
async function synthesizeSphereSpeech(text, options = {}) {
	return (await synthesizeSphereSpeechTimed(text, options)).audio;
}
var SPEECH_LIMIT_MS = 6e4;
async function synthesizeSphereSpeechTimed(text, options = {}) {
	const key = process.env["YANDEX_API_KEY"];
	const folder = process.env["YANDEX_FOLDER_ID"];
	if (!key || !folder) throw new SpeechKitError("not_started");
	if (!text.trim() || text.length > 5e3) throw new SpeechKitError("not_started");
	const body = speechKitRequest(text, options.narration === true, options.position, options.beats, options.childName);
	const limit = AbortSignal.timeout(SPEECH_LIMIT_MS);
	const started = Date.now();
	const purpose = options.narration === true ? "narration" : "speech";
	const timing = (outcome, answeredMs) => eveningLog("speech", {
		purpose,
		outcome,
		characters: body.text.length,
		answeredMs,
		ms: Date.now() - started
	});
	let response;
	try {
		response = await fetch("https://tts.api.cloud.yandex.net/tts/v3/utteranceSynthesis", {
			method: "POST",
			headers: {
				Authorization: `Api-Key ${key}`,
				"x-folder-id": folder,
				"Content-Type": "application/json"
			},
			body: JSON.stringify(body),
			signal: options.signal ? AbortSignal.any([options.signal, limit]) : limit,
			redirect: "manual"
		});
	} catch {
		console.error("SpeechKit transport failure", { stage: "request" });
		timing(limit.aborted ? "timeout" : "no_answer");
		throw new SpeechKitError("unknown");
	}
	if (!response.ok) {
		console.error("SpeechKit rejected synthesis", { status: response.status });
		timing(`refused_${response.status}`);
		throw new SpeechKitError(response.status < 500 ? "not_started" : "unknown", response.status);
	}
	console.info("Speech usage", JSON.stringify({
		purpose,
		characters: body.text.length
	}));
	const answeredMs = Date.now() - started;
	let stage = "response_body";
	try {
		const chunks = [];
		const words = [];
		for (const line of (await response.text()).split(/\r?\n/u)) {
			if (!line.trim()) continue;
			stage = "response_frame";
			const frame = frameSchema.parse(JSON.parse(line));
			stage = "provider_frame";
			if (frame.error) throw new SpeechKitError("unknown");
			const encoded = frame.result?.audioChunk?.data;
			stage = "audio_decode";
			if (encoded) chunks.push(Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0)));
			for (const timing of frame.result?.wordTimings ?? []) if (Number.isFinite(timing.startMs) && Number.isFinite(timing.lengthMs)) words.push([
				timing.word,
				timing.startMs,
				timing.startMs + timing.lengthMs
			]);
		}
		stage = "empty_audio";
		const audio = new Blob(chunks, { type: "audio/mpeg" });
		if (!audio.size) throw new SpeechKitError("unknown");
		timing("ready", answeredMs);
		return {
			audio,
			words
		};
	} catch {
		console.error("SpeechKit response failure", {
			stage,
			status: response.status
		});
		timing(limit.aborted ? "timeout" : `broken_${stage}`, answeredMs);
		throw new SpeechKitError("unknown");
	}
}
async function speechBase64(audio) {
	const bytes = new Uint8Array(await audio.arrayBuffer());
	let binary = "";
	for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
	return btoa(binary);
}
//#endregion
export { effectBeats as a, synthesizeSphereSpeechTimed as c, YANDEX_SPHERE_VOICE as i, yandex_speech_server_Bb6AHOuD_exports as l, SPHERE_SPEECH_ROLE as n, speechBase64 as o, SpeechKitError as r, synthesizeSphereSpeech as s, SPHERE_LIVE_SPEED as t };
