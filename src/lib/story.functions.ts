import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { buildWorldContext, mergeStory } from "./world-context";
import { generatedSchema, worldSchema } from "./world-schema";
import { COOLDOWN_MS } from "./cooldown";
import { toJson } from "./universe.functions";

const Input = z.object({
  child: z.object({ name: z.string(), age: z.number(), character: z.string(), hobbies: z.string(), favorites: z.string() }),
  world: z.object({
    stories: z.array(z.object({ id: z.string(), title: z.string(), genre: z.string(), summary: z.string(), date: z.string() })),
    characters: z.array(z.object({ id: z.string(), name: z.string(), kind: z.string(), speechStyle: z.string(), lastSeenStoriesAgo: z.number() })),
    locations: z.array(z.object({ id: z.string(), name: z.string(), description: z.string(), lastVisitedStoriesAgo: z.number() })),
    artifacts: z.array(z.object({ id: z.string(), name: z.string(), description: z.string(), timesUsed: z.number() })),
    openThreads: z.array(z.string()),
  }),
});

const GENRES = ["детектив", "исследование", "комедия положений", "научная загадка", "дружба", "морское приключение", "загадка времени", "изобретательство"];

export type GeneratedStory = {
  title: string;
  summary: string;
  genre: string;
  mood: "calm" | "mystery" | "funny" | "adventure" | "wonder";
  art: "space" | "forest" | "moon" | "castle" | "sea";
  scenes: { title: string; text: string; sfx: string }[];
  returningCharacterIds: string[];
  newCharacters: { name: string; kind: string; description: string; speechStyle: string }[];
  location: { existingId?: string | undefined; name: string; description: string };
  usedArtifactIds: string[];
  newArtifact: { name: string; description: string; icon: string } | null;
  openThread: string;
};

export const generateStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: stored, error: readError } = await context.supabase.rpc("read_universe");
    if (readError || !stored) throw new Error("Сначала сохраните профиль ребёнка");
    const world = worldSchema.parse({ ...stored as object, job: null });
    const data = Input.parse({ child: world.child, world: buildWorldContext(world) });
    const { data: jobId, error: lockError } = await supabaseAdmin.rpc("begin_story", { p_user: context.userId, p_cooldown_ms: COOLDOWN_MS });
    if (lockError || !jobId) throw new Error(lockError?.message.includes("COOLDOWN") ? "Следующая сказка будет доступна через 18 часов после предыдущей" : "Сказка уже создаётся. Дождитесь завершения.");
    try {
    const { generateResponse } = await import("@lovable.dev/ai-gateway");
    const recentGenres = data.world.stories.slice(0, 3).map((s) => s.genre);
    const allowed = GENRES.filter((g) => !recentGenres.includes(g));
    const genre = allowed[Math.floor(Math.random() * allowed.length)] ?? GENRES[0];

    const forgottenChars = [...data.world.characters].sort((a, b) => b.lastSeenStoriesAgo - a.lastSeenStoriesAgo).slice(0, 2);
    const forgottenLoc = [...data.world.locations].sort((a, b) => b.lastVisitedStoriesAgo - a.lastVisitedStoriesAgo)[0];
    const unusedArtifacts = data.world.artifacts.filter((a) => a.timesUsed === 0);

    const system = `Ты — выдающийся русский детский писатель и сценарист аудиопостановок. Пишешь сказки на ночь для ребёнка, который всегда главный герой.
Жёсткие правила:
- Длина: 1000–1200 слов суммарно, ровно 6–8 сцен по 140–190 слов. Это ~8 минут чтения вслух.
- Жанр этой сказки: «${genre}». Конфликт и структура должны быть свежими, не повторять прошлые сюжеты.
- Анти-клише: никаких «и он понял, что дружба — главное», никаких морализаторских выводов в финале, никаких «жили-были». Юмор, конкретные детали, неожиданные повороты, тёплый, тихий, сонный финал.
- Каждый персонаж говорит своим узнаваемым речевым кодом (указан). Диалоги через тире «—».
- Сквозная вселенная: верни забытых друзей и места, используй найденные ранее артефакты как «чеховские ружья», можешь закрыть одну из открытых сюжетных нитей. Оставь одну новую маленькую загадку на будущее.
- Ребёнок решает проблему сам, своей смекалкой, характером и увлечениями.
- Верни СТРОГО JSON без markdown.`;

    const user = `Ребёнок: ${data.child.name}, ${data.child.age} лет. Характер: ${data.child.character}. Увлечения: ${data.child.hobbies}. Любимое: ${data.child.favorites}.

История вселенной (новые сверху):
${data.world.stories.map((s) => `- [${s.date}] «${s.title}» (${s.genre}): ${s.summary}`).join("\n") || "пока пусто"}

Персонажи (id | имя | кто | речевой код | сказок назад):
${data.world.characters.map((c) => `${c.id} | ${c.name} | ${c.kind} | ${c.speechStyle} | ${c.lastSeenStoriesAgo}`).join("\n")}

Локации (id | название | описание | сказок назад):
${data.world.locations.map((l) => `${l.id} | ${l.name} | ${l.description} | ${l.lastVisitedStoriesAgo}`).join("\n")}

Артефакты (id | название | свойство | сколько раз использован):
${data.world.artifacts.map((a) => `${a.id} | ${a.name} | ${a.description} | ${a.timesUsed}`).join("\n")}

Открытые сюжетные нити: ${data.world.openThreads.join("; ") || "нет"}

Рекомендация памяти: давно не появлялись — ${forgottenChars.map((c) => c.name).join(", ") || "—"}; давно не посещали — ${forgottenLoc?.name ?? "—"}; ни разу не использованы — ${unusedArtifacts.map((a) => a.name).join(", ") || "—"}. Задействуй хотя бы одного забытого друга и один неиспользованный артефакт. Можно добавить 0–1 нового персонажа и 0–1 новый артефакт.

JSON-схема ответа:
{"title":string,"summary":string (1 предложение-интрига),"genre":"${genre}","mood":"calm"|"mystery"|"funny"|"adventure"|"wonder","art":"space"|"forest"|"moon"|"castle"|"sea" (визуальная тема),"scenes":[{"title":string,"text":string,"sfx":"wind"|"chime"|"steps"|"water"|"magic"|"laugh"}],"returningCharacterIds":[id],"newCharacters":[{"name","kind","description","speechStyle"}],"location":{"existingId"?:id,"name","description"},"usedArtifactIds":[id],"newArtifact":{"name","description","icon":"gem"|"key"|"compass"|"flame"|"shell"|"feather"|"star"|"map"}|null,"openThread":string}`;

    const res = await generateResponse({
      model: "openai/gpt-6.1-terra",
      instructions: system,
      input: user,
    });
    let text = "";
    for (const item of res.output ?? []) {
      if (item.type === "message") for (const c of item.content ?? []) if (c.type === "output_text") text += c.text;
    }
    const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
    const parsed = generatedSchema.parse(JSON.parse(json));
    const { next, storyId } = mergeStory(world, parsed);
    const { error: saveError } = await supabaseAdmin.rpc("finish_story", { p_user: context.userId, p_job: jobId, p_world: toJson(next), p_story: storyId });
    if (saveError) throw new Error("Не удалось сохранить сказку");
    return { storyId };
    } catch (error) {
      console.error("Story job failed", jobId, error);
      await supabaseAdmin.from("generation_jobs").update({ status: "error", error: "Создание сказки не завершилось" }).eq("id", jobId).eq("user_id", context.userId);
      throw new Error("Не удалось завершить сказку. Ваш мир сохранён, ограничение не списано.");
    }
  });
