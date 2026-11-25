// Shared directing, not a promise that separate speech models render identically.
export const SPHERE_VOICE_DELIVERY = `Голос Сферы — тёплый, мягкий мужской голос сказочника, среднего-низкого регистра, без нарочитого баса. Говори на естественном русском языке с русским произношением и ударениями, без англоязычной манеры и растягивания гласных. Доверительная интонация, доброжелательная улыбка в голосе и лёгкое удивление при открытии. Различай вопрос, шутку и загадку; не читай всё с одной мелодией. Спокойный разговорный темп, короткие смысловые паузы, отчётливые окончания слов. Не шепчи, не добавляй слышимое дыхание, не сюсюкай и не изображай диктора. Даже в приключении избегай крика и резких скачков громкости. В разговоре и сказке ты один и тот же персонаж: сохраняй тембр и манеру, не объявляй переключение.`;

export const SPHERE_DIALOGUE_SPEED = 0.96;
export const SPHERE_NARRATION_SPEED = 0.92;
export const SPHERE_SETTLING_SPEED = 0.89;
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
  const blocks = plain.split(/\n\s*\n|\n(?=\s*[—–])/u);
  let budget = narration ? 2000 : 700;
  let cues = 0;
  const settling = sphereSpeechSpeed(narration, position) === SPHERE_SETTLING_SPEED;
  const directed = blocks
    .map((block, index) => {
      if (!index || !block.trim() || cues >= (narration ? 6 : 2)) return block;
      const previous = blocks[index - 1]?.trim() ?? "";
      // Do not interrupt a sentence merely because it wrapped onto a new line.
      if (!/[.!?…][»”"]?$/u.test(previous)) return block;
      const pause = settling ? 450 : 350;
      if (budget < pause) return block;
      budget -= pause;
      cues++;
      return `sil<[${pause}]> ${block}`;
    })
    .join("\n\n");
  // Markup must not turn a valid long scene into a rejected paid request.
  return directed.length <= 5000 ? directed : plain;
}

export const SPHERE_NARRATION_DELIVERY = `${SPHERE_VOICE_DELIVERY}
Читай переданный русский текст дословно, без вступлений, вопросов, объяснений, добавленных слов и звуковых эффектов. Рассказывай живую историю ребёнку 7–10 лет, не декламируй: любопытство в открытиях, лёгкая улыбка в смешном, спокойная тайна в загадках. Реплики персонажей различай маленькими изменениями интонации, не меняя основной голос. Между фразами — естественные смысловые паузы, без затяжной тишины. К тёплым заключительным предложениям мягко успокаивайся, но сохраняй слышимость каждого слова.`;
