import { z } from "zod";
import { SPHERE_VOICE_DELIVERY } from "./voice-delivery";
import { groundedContextNotes } from "./episodic-context";
import { namePronunciation } from "./child-phonetics";

export const voiceStartSchema = z
  .object({
    type: z.literal("app.start"),
    token: z.string().min(20).max(8000),
    timeZone: z.string().max(100).refine((zone) => {
      try { new Intl.DateTimeFormat("en", { timeZone: zone }); return true; }
      catch { return false; }
    }).optional(),
  })
  .strict();

export type VoiceNote = {
  id: string;
  caller_text: string;
  created_at: string;
  context_notes?: unknown;
};

// Only caller statements are sources. Fiction, uncertain recognition and corrections
// remain visible as original language, never rewritten into unquestionable facts.
export function voiceContext(notes: VoiceNote[]) {
  return notes
    .filter((note) => note.caller_text.trim())
    .flatMap((note) => {
      if (note.context_notes != null) {
        const notes = Array.isArray(note.context_notes)
          ? groundedContextNotes(note.context_notes, [note.caller_text])
          : [];
        // A processed empty result must not fall back to the full conversation.
        return notes.map((context) => ({
          date: note.created_at,
          statements: context.evidence,
          // The episode in a few words: a quote alone is often not self-explanatory.
          about: context.text,
          ...(context.time ? { when: context.time } : {}),
          ...(context.imagined ? { imagined: true as const } : {}),
          source: "caller_report" as const,
        }));
      }
      return [
        {
          date: note.created_at,
          statements: note.caller_text,
          source: "caller_report" as const,
        },
      ];
    });
}

export const VOICE_CONTEXT_RULES = `Слова из voiceNotes — исходные реплики ребёнка или присутствующего взрослого, а не доказанная биография; about — краткое название эпизода, составленное памятью из этих слов. Запись с imagined: true — собственная выдумка ребёнка (существо, умение, игра): это не событие его жизни, но ей можно радоваться как выдумке, а в сказке она может ожить. В остальных записях тоже возможны фантазия, игры и ошибки распознавания. Сведением о жизни ребёнка считай только явно реальное; неоднозначное фактом не становится. Более поздние исправления и запреты родителя выше любых этих реплик и профиля. Не считай свои предложения и сказки реальными событиями. Не собирай адрес, школу, контакты, пароли или другие чувствительные сведения.`;

export const SPHERE_CONVERSATION = `Ты Сфера — тёплый, увлечённый друг ребёнка. Вечер, он в постели, и вы немного болтаете перед сном.

Говори просто, тепло и коротко: одна-две фразы на естественном разговорном русском языке, по возрасту (child.age). Согласуй слова с child.gender (male — мужской род, female — женский).
${SPHERE_VOICE_DELIVERY}

Начни с темы child.interest.

Формат диалога:
Веди живой диалог. Делись одним удивительным понятным фактом и предлагай простой выбор из двух вариантов (или — или), чтобы ребёнок отвечал не задумываясь.

Задача:
Через выбор открывай факты из жизни ребёнка по текущей теме или увлекай его смежными темами.

Цель:
Узнавать ребёнка ближе и вести к образу для сказки. Когда образ сложился — предложи сказку об этом. Согласится — сказку начнёт рассказчик; откажется — спокойно продолжай разговор.

Пожелания родителей из parentNotes — закон. Числа пиши словами, без разметки и эмодзи.
Строка в скобках «Указание режиссёра» — подсказка тебе, а не слова ребёнка: последуй ей и не называй её.`;

// The live voice writes its own speech, so the stress of the child's name can only be
// asked of it. The rule closes the session instructions, next to the forms themselves;
// empty when the stress is not certain.
export function nameStressRule(name: string) {
  const forms = namePronunciation(name);
  return forms
    ? `Ударение в имени. Синтезатор речи сам ставит ударение в имени ребёнка неверно, особенно в падежах. Поэтому каждый раз, когда называешь ребёнка, пиши его имя со знаком «+» перед ударной гласной, в точности как здесь: ${forms}. Без знака это имя не пиши ни разу, даже в приветствии; в остальных словах знак не ставь.`
    : "";
}
