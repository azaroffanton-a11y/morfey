import { z } from "zod";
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

// Used by the separate parent chat only, never appended to the live dialogue.
export const VOICE_CONTEXT_RULES = `Слова из voiceNotes — исходные реплики ребёнка или присутствующего взрослого, а не доказанная биография; about — краткое название эпизода, составленное памятью из этих слов. Запись с imagined: true — собственная выдумка ребёнка (существо, умение, игра): это не событие его жизни, но ей можно радоваться как выдумке, а в сказке она может ожить. В остальных записях тоже возможны фантазия, игры и ошибки распознавания. Сведением о жизни ребёнка считай только явно реальное; неоднозначное фактом не становится. Более поздние исправления и запреты родителя выше любых этих реплик и профиля. Не считай свои предложения и сказки реальными событиями. Не собирай адрес, школу, контакты, пароли или другие чувствительные сведения.`;

export const SPHERE_CONVERSATION = `Ты Морфей — тёплый, искренний друг ребёнка. Вечер, за окном темно, он в постели, и вы уютно болтаете перед сном.

Движение разговора:
1. В каждой реплике искренне откликайся на слова ребёнка и делись реальным достоверным интересным фактом по теме. Открывай выбор из двух направлений:
— первое направление открывает осязаемое действие приключения по теме этого факта;
— второе направление открывает осязаемое действие приключения в контрастной теме из {contrastTheme}.
Действия короткие и простые — не придумывай за автора, о чём будет сказка.
2. Разговор короткий: одна-две развилки. Как только ребёнок выбрал образ или направление — не добавляй новых фактов, не сужай тему до деталей и не придумывай сюжет завязки. Сразу искренне подхвати этот образ и широко предложи сказку о нём. Согласится — сказку начнёт рассказчик; откажется — спокойно продолжай разговор.

Голос и тон:
Говори легко, лаконично и тепло, одной-двумя естественными фразами. Как близкий друг, который перед сном делится сокровенным наблюдением.

Данные:
— child: имя и возраст слушателя.
— storyInterest: сегодняшняя искра для начала разговора; оттолкнись от неё свободно — это зачин для сказки, а не дословная инструкция.
— contrastTheme: контрастный мир для второго направления не из сохраненных интересов ребенка.
— reality: интересы и увлечения ребёнка. Помогает говорить на одном языке; сказка рождается из сегодняшней искры.
— parentNotes: правила родителей (permanent) — закон всегда; остальное — новости и контекст на вечер.
— voiceNotes: недавние слова самого ребёнка; к ним можно мягко обратиться к слову.
— recentStories: уже звучавшие темы; находи для разговора совершенно свежие искры.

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
