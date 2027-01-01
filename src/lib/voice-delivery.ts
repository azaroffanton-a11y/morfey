import { speechPronunciation } from "./speech-pronunciation";
import { plainMorfeyText } from "./plain-text";

// Shared directing, not a promise that separate speech models render identically.
export const SPHERE_VOICE_DELIVERY = `Голос Морфея — тёплый, мягкий голос сказочника и живого друга. Говори на естественном разговорном русском языке, спокойно и доверительно. Разговорный темп, короткие смысловые паузы, отчётливые окончания слов. В разговоре и сказке ты один и тот же персонаж: сохраняй тембр и манеру, не объявляй переключение.`;
// Owner decision (8 Dec 2026): the tale keeps this detailed direction; the short one is dialogue-only.
const NARRATION_VOICE = `Голос Морфея — тёплый, мягкий мужской голос сказочника, среднего-низкого регистра, без нарочитого баса. Говори на естественном русском языке с русским произношением и ударениями, без англоязычной манеры и растягивания гласных. Доверительная интонация, доброжелательная улыбка в голосе и лёгкое удивление при открытии. Различай вопрос, шутку и загадку; не читай всё с одной мелодией. Спокойный разговорный темп, короткие смысловые паузы, отчётливые окончания слов. Не шепчи, не добавляй слышимое дыхание, не сюсюкай и не изображай диктора. Даже в приключении избегай крика и резких скачков громкости. В разговоре и сказке ты один и тот же персонаж: сохраняй тембр и манеру, не объявляй переключение.`;

export const SPHERE_DIALOGUE_SPEED = 0.88;
// The live dialogue voice accepts 0.9–1.2 only: its slowest setting is the nearest to
// SPHERE_DIALOGUE_SPEED, which the bridge and waiting lines still use.
export const SPHERE_LIVE_SPEED = 0.9;
export const SPHERE_NARRATION_SPEED = 0.88;
export const SPHERE_SETTLING_SPEED = 0.85;
export const SPHERE_SPEECH_ROLE = "good";

export type NarrationPosition = { scene: number; sceneCount: number };
// Room after the sentence containing `anchor` for a sound that answers the action
// (three knocks, a key turning). Directing only: prose and anchors stay untouched.
export type SpeechBeat = { anchor: string; ms: number };
export const PARAGRAPH_PAUSE_MS = 880;
// A single answering sound needs about this long to be heard before the next words.
export const EFFECT_BEAT_MS = 980;
const BEAT_BUDGET_MS = 7000;
// Which of a scene's sounds get a pause: those that answer an action. A sound that lasts
// together with the action (steps, rustle) plays under the words and needs none.
export function effectBeats(
  cues: { anchor: string; count?: number | undefined; when?: "at" | "after" | undefined }[],
): SpeechBeat[] {
  return cues.flatMap((cue) =>
    cue.when === "at"
      ? []
      : [
          {
            anchor: cue.anchor,
            ms: cue.count && cue.count > 1 ? 250 + cue.count * 330 : EFFECT_BEAT_MS,
          },
        ],
  );
}
const SENTENCE_BOUNDARY = /([.!?…]+[»”"]?)(\s+)(?=\S)/gu;

export function sphereSpeechSpeed(narration: boolean, position?: NarrationPosition) {
  if (!narration) return SPHERE_DIALOGUE_SPEED;
  const settling =
    position &&
    position.sceneCount >= 6 &&
    position.scene >= position.sceneCount - 2 &&
    position.scene < position.sceneCount;
  return settling ? SPHERE_SETTLING_SPEED : SPHERE_NARRATION_SPEED;
}

// Provider-only directing. Never persist this text or use it for sound anchors.
// Internal breathing space is bounded; scene edges remain free of added silence.
export function sphereSpeechText(
  text: string,
  narration: boolean,
  position?: NarrationPosition,
  beats?: SpeechBeat[],
  // Stress forms of the listening child's name (`nameStressForms`).
  names?: ReadonlyMap<string, string>,
) {
  const plain = plainMorfeyText(text)
    .replace(/sil<\[\d+\]>|<\[(?:tiny|small|medium|large|huge|accented)\]>/gu, "")
    .replace(/(?:\.{3,}|…)(?=[»”"]?(?:\s|$))/gu, ".")
    .trim();
  const pronounced = speechPronunciation(plain, names);
  // One directing profile for every mode; bounded pauses never alter stored prose.
  void narration;
  void position;
  let budget = Math.min(12000, Math.max(1500, plain.split(/\s+/u).length * 45));
  // Pauses for sounds are few and are what the scene's effects are heard in: they have
  // their own bound and are never the ones dropped when ordinary pauses run out.
  let beatBudget = BEAT_BUDGET_MS;
  // Boundary numbers are counted on the cleaned prose, which pronunciation hints
  // do not re-punctuate, so a beat lands after the sentence that holds its anchor.
  const beatAt = new Map<number, number>();
  for (const beat of beats ?? []) {
    const at = plain.indexOf(beat.anchor);
    if (at < 0) continue;
    const before = plain.slice(0, at + beat.anchor.length);
    const index = before.match(SENTENCE_BOUNDARY)?.length ?? 0;
    beatAt.set(index, Math.max(beatAt.get(index) ?? 0, Math.min(1600, Math.max(0, beat.ms))));
  }
  let boundaryIndex = -1;
  const directed = pronounced.replace(
    SENTENCE_BOUNDARY,
    (boundary: string, punctuation: string, space: string, offset: number) => {
      boundaryIndex++;
      const prefix = pronounced.slice(0, offset + punctuation.length);
      // Keep author attribution connected to direct speech and skip abbreviations.
      const following = pronounced.slice(offset + boundary.length);
      if (
        /^—\s*[а-яё]/u.test(following) ||
        /(?:^|\s)(?:[А-ЯЁ]|т|д|г|ул|им|стр|рис|др)\.$/u.test(prefix)
      )
        return boundary;
      const paragraph = /\n\s*\n/u.test(space) || (/\n/u.test(space) && /^—/u.test(following));
      const ordinary =
        paragraph && /^—/u.test(following)
          ? 180
          : paragraph
            ? PARAGRAPH_PAUSE_MS
            : /[!?]/u.test(punctuation)
              ? 450
              : 340;
      const beat = beatAt.get(boundaryIndex) ?? 0;
      let pause = ordinary;
      if (beat > ordinary && beatBudget >= beat) {
        beatBudget -= beat;
        pause = beat;
      } else if (budget >= ordinary) budget -= ordinary;
      else return boundary;
      return `${punctuation}${space}sil<[${pause}]> `;
    },
  );
  // A modest entrance into direct speech distinguishes the character without
  // guessing their age or changing Alexander's timbre or per-request speed.
  const dialogue = directed.replace(
    /(^|\n)([ \t]*—[ \t]+)/gu,
    (boundary: string, start: string, dash: string) => {
      if (!start || budget < 180) return boundary;
      budget -= 180;
      return `${start}sil<[180]> ${dash}`;
    },
  );
  const expressive = dialogue.replace(
    /([,;:]\s+)(?=(?:потому что|когда|словно|будто|но|а)\s)/giu,
    (boundary: string) => {
      if (budget < 140) return boundary;
      budget -= 140;
      return `${boundary}sil<[140]> `;
    },
  );
  // Markup must not turn a valid long scene into a rejected paid request.
  return expressive.length <= 5000 ? expressive : pronounced.length <= 5000 ? pronounced : plain;
}

export const SPHERE_NARRATION_DELIVERY = `${NARRATION_VOICE}
Читай переданный русский текст дословно, без вступлений, вопросов, объяснений, добавленных слов и звуковых эффектов. Рассказывай живую историю ребёнку 7–10 лет, не декламируй: любопытство в открытиях, лёгкая улыбка в смешном, спокойная тайна в загадках. Реплики персонажей различай маленькими изменениями интонации, не меняя основной голос. Между фразами — естественные смысловые паузы, без затяжной тишины. К тёплым заключительным предложениям мягко успокаивайся, но сохраняй слышимость каждого слова.`;
