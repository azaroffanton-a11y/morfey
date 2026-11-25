import { speechPronunciation } from "./speech-pronunciation";

// Shared directing, not a promise that separate speech models render identically.
export const SPHERE_VOICE_DELIVERY = `Голос Сферы — тёплый, мягкий мужской голос сказочника, среднего-низкого регистра, без нарочитого баса. Говори на естественном русском языке с русским произношением и ударениями, без англоязычной манеры и растягивания гласных. Доверительная интонация, доброжелательная улыбка в голосе и лёгкое удивление при открытии. Различай вопрос, шутку и загадку; не читай всё с одной мелодией. Спокойный разговорный темп, короткие смысловые паузы, отчётливые окончания слов. Не шепчи, не добавляй слышимое дыхание, не сюсюкай и не изображай диктора. Даже в приключении избегай крика и резких скачков громкости. В разговоре и сказке ты один и тот же персонаж: сохраняй тембр и манеру, не объявляй переключение.`;

export const SPHERE_DIALOGUE_SPEED = 0.99;
export const SPHERE_NARRATION_SPEED = 0.93;
export const SPHERE_SETTLING_SPEED = 0.88;
export const SPHERE_SPEECH_ROLE = "good";

export type NarrationPosition = { scene: number; sceneCount: number };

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
export function sphereSpeechText(text: string, narration: boolean, position?: NarrationPosition) {
  const plain = text
    .replace(/sil<\[\d+\]>|<\[(?:tiny|small|medium|large|huge|accented)\]>/gu, "")
    .trim();
  const pronounced = speechPronunciation(plain);
  let budget = narration ? Math.min(8000, Math.max(1500, plain.split(/\s+/u).length * 40)) : 700;
  const settling = sphereSpeechSpeed(narration, position) === SPHERE_SETTLING_SPEED;
  const directed = pronounced.replace(
    /([.!?…]+[»”"]?)(\s+)(?=\S)/gu,
    (boundary: string, punctuation: string, space: string, offset: number) => {
      const prefix = pronounced.slice(0, offset + punctuation.length);
      // Keep author attribution connected to direct speech and skip abbreviations.
      const following = pronounced.slice(offset + boundary.length);
      if (
        /^—\s*[а-яё]/u.test(following) ||
        /(?:^|\s)(?:[А-ЯЁ]|т|д|г|ул|им|стр|рис|др)\.$/u.test(prefix)
      )
        return boundary;
      const paragraph = /\n\s*\n/u.test(space) || (/\n/u.test(space) && /^—/u.test(following));
      const pause = paragraph
        ? settling
          ? 750
          : 600
        : /[!?…]/u.test(punctuation)
          ? 450
          : settling
            ? 400
            : narration
              ? 320
              : 250;
      if (budget < pause) return boundary;
      budget -= pause;
      return `${punctuation}${space}sil<[${pause}]> `;
    },
  );
  // Markup must not turn a valid long scene into a rejected paid request.
  return directed.length <= 5000 ? directed : pronounced.length <= 5000 ? pronounced : plain;
}

export const SPHERE_NARRATION_DELIVERY = `${SPHERE_VOICE_DELIVERY}
Читай переданный русский текст дословно, без вступлений, вопросов, объяснений, добавленных слов и звуковых эффектов. Рассказывай живую историю ребёнку 7–10 лет, не декламируй: любопытство в открытиях, лёгкая улыбка в смешном, спокойная тайна в загадках. Реплики персонажей различай маленькими изменениями интонации, не меняя основной голос. Между фразами — естественные смысловые паузы, без затяжной тишины. К тёплым заключительным предложениям мягко успокаивайся, но сохраняй слышимость каждого слова.`;
