// The improvement loop. A frozen set of saved talks; each variant of the service (a copy
// of the project with the Editor's change applied) makes the road and the tale for them
// again on the production path after consent, the same readers judge every case, a blind
// editor compares variants in pairs, the product arbiter audits every review and the
// Editor prepares the next variant. Reads the account, writes nothing to it and nothing
// to the series ledger. Every paid answer is saved once and never asked again.
//
// Run from the variant's own project copy (imports and briefs are that copy's):
//   bun scripts/experiments/loop.ts cases --variant v0 --account <id> --cases a,b,c
//   bun scripts/experiments/loop.ts duel  --a v0 --b v1
//   bun scripts/experiments/loop.ts audit --a v0 [--b v1]
//   bun scripts/experiments/loop.ts edit  --base v0 --audit v1 --next v2
//   bun scripts/experiments/loop.ts apply --next v2      (writes the Editor's briefs here)
//   bun scripts/experiments/loop.ts summary
import { streamMessage } from "@lovable.dev/ai-gateway";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { voiceMemory } from "../../src/lib/child-voice.server";
import { assessStoryIntent, intentEvening, INTENT_INSTRUCTIONS } from "../../src/lib/story-intent.server";
import { prepareStoryBrief } from "../../src/lib/story-brief";
import { storyConfirmation, type DialogueLine } from "../../src/lib/sphere-story";
import { STORY_SYSTEM, storyCanonical, storyPrompt, storyRequest } from "../../src/lib/story-generation.server";
import { selectStoryFacts } from "../../src/lib/story-facts.server";
import { storyFactCandidates, storyWritingContext } from "../../src/lib/world-context";
import { parseProse, storyText } from "../../src/lib/storycraft";
import { firstClosedScene } from "../../src/lib/story-stream";
import { ask, readAccount } from "./bench";
import {
  CHILD_JUDGE,
  LOOP_EDITOR,
  PAIR_JUDGE,
  PRODUCT_ARBITER,
  SCREENWRITER_JUDGE,
  judgement,
  scoresOf,
  type EveningText,
} from "./judges";
import { readLedger, withBenchEvenings } from "./ledger";
import { EVENING_MODELS } from "./policy";

const arg = (name: string) => {
  const at = process.argv.indexOf(`--${name}`);
  return at < 0 ? undefined : process.argv[at + 1];
};
const need = (name: string) => {
  const value = arg(name);
  if (!value) throw new Error(`Missing --${name}`);
  return value;
};
const command = process.argv[2];
const root = arg("out") ?? "/mnt/documents/evenings/loop";
const evenings = "/mnt/documents/evenings";
const TARGET = 8;

type Case = {
  variant: string;
  from: string;
  startedAt: string;
  child: EveningText["child"];
  dialogue: EveningText["dialogue"];
  rule?: string;
  brief?: { handoff: string; waiting: string[] };
  canonical?: string;
  story?: { raw: string; plan: string; title: string; scenes: { title: string; text: string }[] };
  timings: Record<string, number>;
  judges: Record<string, { model: string; text: string }>;
  error?: string;
};
type SavedRun = {
  child: EveningText["child"];
  dialogue: DialogueLine[];
  log: { speaker: string; text: string }[];
};

const read = <T>(file: string) => JSON.parse(readFileSync(file, "utf8")) as T;
const caseFile = (variant: string, from: string) => `${root}/${variant}/${from}.json`;
const words = (text: string) => text.split(/\s+/u).filter(Boolean).length;
const textOf = (run: Case): EveningText => ({
  child: run.child,
  dialogue: run.dialogue,
  handoff: run.brief?.handoff ?? "",
  waiting: run.brief?.waiting ?? [],
  story: run.story ? { title: run.story.title, scenes: run.story.scenes } : null,
});

// One saved talk taken through this variant's path after consent: the orchestrator's
// decision with the opening, the request, the author. Then the two readers.
async function playCase(owner: string, variant: string, from: string) {
  const file = caseFile(variant, from);
  mkdirSync(`${root}/${variant}`, { recursive: true });
  const source = read<SavedRun>(`${evenings}/${from}.json`);
  const run: Case = existsSync(file)
    ? read<Case>(file)
    : {
        variant,
        from,
        startedAt: new Date().toISOString(),
        child: source.child,
        dialogue: source.log.flatMap((line) =>
          line.speaker === "sphere" || line.speaker === "child"
            ? [{ speaker: line.speaker, text: line.text }]
            : [],
        ),
        timings: {},
        judges: {},
      };
  const save = () => writeFileSync(file, JSON.stringify(run, null, 2));
  // A case that failed keeps its failure: an unknown paid outcome is not replayed.
  if (run.error) return run;
  if (!run.story) {
    if (existsSync(file)) {
      run.error = "Прогон был прерван до конца сказки; повторно не запускался.";
      save();
      return run;
    }
    save();
    try {
      const ledger = readLedger(`/mnt/documents/.lovable/evenings/${owner}-main.json`);
      const at = ledger.findIndex((evening) => evening.name === from);
      const saved = ledger[at];
      if (!saved) throw new Error(`The series holds no evening ${from}`);
      const stored = await readAccount(owner);
      const memory = voiceMemory(withBenchEvenings(stored, ledger.slice(0, at)));
      const previousSpeech = [
        ...memory.recentDialogue.flatMap((call) =>
          call.lines.filter((line) => line.role === "assistant").map((line) => line.text),
        ),
        ...memory.recentTransitions,
      ];
      let began = Date.now();
      const decision = await assessStoryIntent(
        source.dialogue,
        new AbortController().signal,
        crypto.randomUUID(),
        undefined,
        intentEvening(memory),
      );
      run.timings["intent_ms"] = Date.now() - began;
      if (!storyConfirmation(source.dialogue, decision))
        throw new Error("Оркестратор этой версии не распознал согласие ребёнка");
      const brief = prepareStoryBrief(
        source.dialogue,
        decision.handoff,
        decision.waiting,
        previousSpeech,
        decision,
        source.child.name,
        { interest: memory.storyInterest ?? null },
      );
      run.rule = brief.rule;
      run.brief = { handoff: brief.handoff, waiting: brief.waiting };
      save();
      const { story: _told, brief: _brief, ...evening } = saved;
      const tonight = withBenchEvenings(stored, [...ledger.slice(0, at), { ...evening, brief }]);
      const settled = voiceMemory(tonight);
      if (!tonight.world) throw new Error("The account has no child profile");
      const factSelection = await selectStoryFacts(
        storyWritingContext(tonight.world, brief).currentStory,
        storyFactCandidates(tonight.world),
      );
      run.canonical = storyCanonical(
        tonight.world,
        brief,
        Date.parse(saved.at),
        factSelection.status === "fallback"
          ? null
          : { guards: factSelection.guards, optional: factSelection.optional },
      );
      began = Date.now();
      const stream = await streamMessage(storyRequest(STORY_SYSTEM, storyPrompt(run.canonical)), {
        maxRetries: 0,
      });
      let raw = "";
      for await (const piece of stream) {
        const event = piece as { type?: string; delta?: { type?: string; text?: string } };
        if (event.type !== "content_block_delta" || event.delta?.type !== "text_delta") continue;
        raw += event.delta.text ?? "";
        if (run.timings["first_scene_ms"] === undefined && firstClosedScene(raw))
          run.timings["first_scene_ms"] = Date.now() - began;
      }
      run.timings["story_ms"] = Date.now() - began;
      const prose = storyText(raw);
      const parsed = parseProse(prose);
      run.story = {
        raw,
        plan: raw.slice(0, Math.max(0, raw.indexOf(prose.slice(0, 40)))).trim(),
        title: parsed.title,
        scenes: parsed.scenes.map((scene) => ({ title: scene.title, text: scene.text })),
      };
      save();
    } catch (error) {
      run.error = error instanceof Error ? error.message : String(error);
      save();
      return run;
    }
  }
  const evening = textOf(run);
  await Promise.all(
    (
      [
        ["child", EVENING_MODELS.childJudge, CHILD_JUDGE(evening), 5000],
        ["screenwriter", EVENING_MODELS.screenwriter, SCREENWRITER_JUDGE(evening), 24000],
      ] as const
    ).map(async ([role, model, prompt, budget]) => {
      // A reader the gateway refused (HTTP 5xx) never answered: it is asked on the next run.
      const earlier = run.judges[role]?.text;
      if (earlier && !/^ОШИБКА: .*HTTP 5\d\d/u.test(earlier)) return;
      try {
        run.judges[role] = { model, text: await ask(model, prompt.system, prompt.user, budget) };
      } catch (error) {
        run.judges[role] = { model, text: `ОШИБКА: ${error instanceof Error ? error.message : String(error)}` };
      }
      save();
    }),
  );
  return run;
}

const variants = () =>
  existsSync(root)
    ? readdirSync(root)
        .filter((name) => /^v\d+$/u.test(name))
        .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))
    : [];
const casesOf = (variant: string) =>
  readdirSync(`${root}/${variant}`)
    .filter((name) => name.endsWith(".json") && name !== "meta.json")
    .sort()
    .map((name) => read<Case>(`${root}/${variant}/${name}`));
const metaOf = (variant: string) =>
  existsSync(`${root}/${variant}/meta.json`)
    ? read<{ base: string | null; summary: string; engineerNote?: string }>(`${root}/${variant}/meta.json`)
    : { base: null, summary: "Действующая версия сервиса, без изменений." };

// A variant's numbers: each reader's mean for the road and the tale over all cases.
function standing(variant: string) {
  const runs = casesOf(variant);
  const mean = (values: number[]) =>
    values.length ? Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10 : null;
  const reader = (role: "child" | "screenwriter") => {
    const all = runs.flatMap((run) => {
      const scores = scoresOf(run.judges[role]?.text);
      return scores ? [scores] : [];
    });
    return {
      read: all.length,
      road: { clear: mean(all.map((s) => s.road.clear)), fun: mean(all.map((s) => s.road.fun)) },
      story: { clear: mean(all.map((s) => s.story.clear)), fun: mean(all.map((s) => s.story.fun)) },
    };
  };
  const child = reader("child");
  const screenwriter = reader("screenwriter");
  const reached = [child, screenwriter].every(
    (r) => r.read === runs.length && (r.story.clear ?? 0) >= TARGET && (r.story.fun ?? 0) >= TARGET,
  );
  return {
    variant,
    cases: runs.length,
    failed: runs.filter((run) => run.error).map((run) => `${run.from}: ${run.error}`),
    child,
    screenwriter,
    firstSceneSeconds: runs.flatMap((run) =>
      run.timings["first_scene_ms"] === undefined ? [] : [Math.round(run.timings["first_scene_ms"] / 1000)],
    ),
    storyWords: runs.map((run) => words(run.story?.scenes.map((scene) => scene.text).join(" ") ?? "")),
    reached,
  };
}

type Duel = {
  a: string;
  b: string;
  cases: { from: string; first: string; model: string; text: string }[];
};
const duelFile = (a: string, b: string) => `${root}/duels/${a}-vs-${b}.json`;
// Whose text the blind reader preferred, case by case, translated back from 1/2.
function duelResult(duel: Duel) {
  const picks = duel.cases.map((entry) => {
    const verdict = judgement(entry.text);
    // A verdict whose JSON does not parse still names its choices in plain keys.
    const field = (key: string) =>
      String(verdict?.[key] ?? new RegExp(`"${key}"\\s*:\\s*"([^"]*)"`, "u").exec(entry.text)?.[1] ?? "");
    const who = (key: string) => {
      const value = field(key);
      if (value === "1") return entry.first;
      if (value === "2") return entry.first === duel.a ? duel.b : duel.a;
      return "same";
    };
    return {
      from: entry.from,
      clearer: who("clearer"),
      moreFun: who("moreFun"),
      better: who("better"),
      gap: field("gap"),
      why: field("why"),
    };
  });
  const wins = (variant: string) => picks.filter((pick) => pick.better === variant).length;
  return { picks, a: wins(duel.a), b: wins(duel.b), winner: wins(duel.b) > wins(duel.a) ? duel.b : duel.a };
}

const cell = (score: { clear: number | null; fun: number | null }) => `${score.clear ?? "—"} / ${score.fun ?? "—"}`;
function historyText() {
  return variants()
    .map((variant) => {
      const meta = metaOf(variant);
      const s = standing(variant);
      const duel = meta.base && existsSync(duelFile(meta.base, variant)) ? duelResult(read<Duel>(duelFile(meta.base, variant))) : null;
      return [
        `${variant}${meta.base ? ` (поверх ${meta.base})` : " (исходная)"}: ${meta.summary}`,
        ...("engineerNote" in meta && meta.engineerNote ? [`  Заметка инженера: ${meta.engineerNote}`] : []),
        `  Сказка (понятно / интересно, среднее по разговорам): ребёнок ${cell(s.child.story)}, сценарист ${cell(s.screenwriter.story)}. Начало: ребёнок ${cell(s.child.road)}, сценарист ${cell(s.screenwriter.road)}.`,
        `  Первая сцена готова через, с: ${s.firstSceneSeconds.join(", ") || "—"}; слов в сказке: ${s.storyWords.join(", ")}.`,
        ...(s.failed.length ? [`  Сбои: ${s.failed.join("; ")}`] : []),
        ...(duel ? [`  Слепое сравнение с ${meta.base}: ${variant} лучше в ${duel.b} из ${duel.picks.length}, ${meta.base} — в ${duel.a}. Дальше работаем с ${duel.winner}.`] : []),
      ].join("\n");
    })
    .join("\n\n");
}

const taleText = (run: Case) =>
  [
    `Правило чуда (ребёнок его не слышит): ${run.rule || "—"}`,
    "НАЧАЛО",
    run.brief?.handoff ?? "(нет)",
    ...(run.brief?.waiting ?? []).map((line, index) => `[${index + 1}] ${line}`),
    `План автора (ребёнок его не слышит): ${run.story?.plan || "—"}`,
    "СКАЗКА",
    run.story ? `${run.story.title}\n\n${run.story.scenes.map((scene) => `## ${scene.title}\n${scene.text}`).join("\n\n")}` : `(не написана: ${run.error ?? ""})`,
    "ОТЗЫВ РЕБЁНКА",
    run.judges["child"]?.text ?? "(нет)",
    "РАЗБОР СЦЕНАРИСТА",
    run.judges["screenwriter"]?.text ?? "(нет)",
  ].join("\n");

function auditMaterial(a: string, b: string | undefined) {
  const runsA = casesOf(a);
  const duel = b && existsSync(duelFile(a, b)) ? duelResult(read<Duel>(duelFile(a, b))) : null;
  return [
    "ИСТОРИЯ ИТЕРАЦИЙ",
    historyText(),
    "",
    b ? `ПОСЛЕДНЯЯ ПРАВКА (версия B = ${b} поверх A = ${a})\n${metaOf(b).summary}` : `Версия A = ${a}; претендента пока нет.`,
    ...(duel ? ["", "СЛЕПЫЕ СРАВНЕНИЯ", JSON.stringify(duel, null, 1)] : []),
    ...runsA.flatMap((run) => {
      const other = b && existsSync(caseFile(b, run.from)) ? read<Case>(caseFile(b, run.from)) : null;
      return [
        "",
        `████ РАЗГОВОР «${run.from}» (ребёнок ${run.child.name}, ${run.child.age} лет) ████`,
        ...run.dialogue.map((line) => `${line.speaker === "sphere" ? "Морфей" : run.child.name}: ${line.text}`),
        "",
        `──── ВЕРСИЯ A (${a}) ────`,
        taleText(run),
        ...(other ? ["", `──── ВЕРСИЯ B (${b}) ────`, taleText(other)] : []),
      ];
    }),
  ].join("\n");
}

const source = (file: string) => `--- ${file} ---\n${readFileSync(file, "utf8")}`;
const marked = (text: string, name: string) =>
  new RegExp(`<<<${name}\\s*\\n([\\s\\S]*?)\\n>>>`, "u").exec(text)?.[1]?.trim();
// A brief is a template literal constant; the Editor's text replaces it whole.
function setBrief(file: string, constant: string, text: string) {
  const code = readFileSync(file, "utf8");
  const literal = text.replace(/\\/gu, "\\\\").replace(/`/gu, "\\`").replace(/\$\{/gu, "\\${");
  const next = code.replace(new RegExp(`(export const ${constant} = )\`[\\s\\S]*?\`;`, "u"), () => `export const ${constant} = \`${literal}\`;`);
  if (next === code) throw new Error(`Brief ${constant} not found or unchanged in ${file}`);
  writeFileSync(file, next);
}

function summary() {
  const all = variants();
  const lines = [
    "# Цикл улучшений: итоги",
    "",
    "Один и тот же набор сохранённых разговоров; каждая версия заново делает начало сказки и сказку. Оценки — понятно / интересно, из 10, среднее по разговорам. Цель: сказка не ниже 8 / 8 у обоих читателей. Ребёнка-слушателя играет модель.",
    "",
    "| Версия | Поверх | Сказка: ребёнок | Сказка: сценарист | Начало: ребёнок | Начало: сценарист | Слепое сравнение | Цель |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ...all.map((variant) => {
      const meta = metaOf(variant);
      const s = standing(variant);
      const duel = meta.base && existsSync(duelFile(meta.base, variant)) ? duelResult(read<Duel>(duelFile(meta.base, variant))) : null;
      return `| ${variant} | ${meta.base ?? "—"} | ${cell(s.child.story)} | ${cell(s.screenwriter.story)} | ${cell(s.child.road)} | ${cell(s.screenwriter.road)} | ${duel ? `${duel.b}:${duel.a} → ${duel.winner}` : "—"} | ${s.reached ? "да" : "нет"} |`;
    }),
    "",
    "## Все слепые сравнения",
    "",
    ...(existsSync(`${root}/duels`) ? readdirSync(`${root}/duels`).sort() : []).flatMap((name) => {
      const duel = read<Duel>(`${root}/duels/${name}`);
      const result = duelResult(duel);
      return [
        `- **${duel.a} против ${duel.b}**: ${duel.b} лучше в ${result.b} из ${result.picks.length}, ${duel.a} — в ${result.a}.`,
        ...result.picks.map((pick) => `  - ${pick.from}: лучше ${pick.better}, понятнее ${pick.clearer}, интереснее ${pick.moreFun} (${pick.gap || "—"}). ${pick.why}`),
      ];
    }),
    "",
    "## Что менялось",
    "",
    ...all.map((variant) => `- **${variant}** — ${metaOf(variant).summary}`),
    "",
  ];
  for (const variant of all) {
    lines.push(`## ${variant}: тексты и оценки по разговорам`, "");
    for (const run of casesOf(variant)) {
      const child = scoresOf(run.judges["child"]?.text);
      const writer = scoresOf(run.judges["screenwriter"]?.text);
      lines.push(
        `### ${variant} · ${run.from} · ${run.story?.title ?? "сказка не написана"}`,
        "",
        `Сказка: ребёнок ${child ? `${child.story.clear} / ${child.story.fun}` : "—"}, сценарист ${writer ? `${writer.story.clear} / ${writer.story.fun}` : "—"}. Начало: ребёнок ${child ? `${child.road.clear} / ${child.road.fun}` : "—"}, сценарист ${writer ? `${writer.road.clear} / ${writer.road.fun}` : "—"}.`,
        ...(run.error ? ["", `> Сбой: ${run.error}`] : []),
        "",
        `_Правило чуда: ${run.rule || "—"}_`,
        "",
        run.brief?.handoff ?? "",
        "",
        ...(run.brief?.waiting ?? []).map((line) => `${line}\n`),
        ...(run.story?.scenes ?? []).map((scene) => `**${scene.title}**\n\n${scene.text}\n`),
      );
    }
    for (const part of ["audit", "editor"] as const)
      if (existsSync(`${root}/${variant}/${part}.md`))
        lines.push(`### ${variant} · ${part === "audit" ? "Аудит арбитра" : "Редактор: следующая версия"}`, "", readFileSync(`${root}/${variant}/${part}.md`, "utf8"), "");
  }
  writeFileSync(`${root}/loop.md`, lines.join("\n"));
  console.log(lines.slice(0, 8 + all.length).join("\n"));
}

if (command === "cases") {
  const variant = need("variant");
  const owner = need("account");
  const runs = await Promise.all(need("cases").split(",").map((from) => playCase(owner, variant, from)));
  for (const run of runs)
    console.log(run.from, run.error ? `СБОЙ: ${run.error}` : run.story?.title, JSON.stringify(scoresOf(run.judges["child"]?.text)?.story), JSON.stringify(scoresOf(run.judges["screenwriter"]?.text)?.story));
  console.log(JSON.stringify(standing(variant)));
} else if (command === "duel") {
  const a = need("a");
  const b = need("b");
  const file = duelFile(a, b);
  mkdirSync(`${root}/duels`, { recursive: true });
  if (existsSync(file)) throw new Error("This comparison exists");
  const duel: Duel = { a, b, cases: [] };
  writeFileSync(file, JSON.stringify(duel));
  duel.cases = await Promise.all(
    casesOf(a)
      .filter((run) => run.story && existsSync(caseFile(b, run.from)) && read<Case>(caseFile(b, run.from)).story)
      .map(async (run) => {
        const other = read<Case>(caseFile(b, run.from));
        // Which text stands first is fixed by the texts themselves, not by who made them.
        const firstIsA = createHash("sha256").update(`${run.from}${run.story?.raw}${other.story?.raw}`).digest()[0]! % 2 === 0;
        const prompt = PAIR_JUDGE(textOf(run), textOf(firstIsA ? run : other), textOf(firstIsA ? other : run));
        const text = await ask(EVENING_MODELS.arbiter, prompt.system, prompt.user, 8000).catch(
          (error: unknown) => `ОШИБКА: ${error instanceof Error ? error.message : String(error)}`,
        );
        return { from: run.from, first: firstIsA ? a : b, model: EVENING_MODELS.arbiter, text };
      }),
  );
  writeFileSync(file, JSON.stringify(duel, null, 2));
  console.log(JSON.stringify(duelResult(duel), null, 1));
} else if (command === "audit") {
  const a = need("a");
  const b = arg("b");
  const file = `${root}/${b ?? a}/audit.md`;
  if (existsSync(file) && readFileSync(file, "utf8").trim()) throw new Error("This audit exists");
  const prompt = PRODUCT_ARBITER(auditMaterial(a, b));
  writeFileSync(file, "");
  // The audit of six tales is long and reasoning shares the budget; an answer that
  // stops before its decision is a failed call and is kept apart, never taken as whole.
  const answer = await ask(EVENING_MODELS.arbiter, prompt.system, prompt.user, 48000);
  if (!/РЕШЕНИЕ/u.test(answer.slice(-6000))) {
    writeFileSync(`${root}/${b ?? a}/audit-truncated-${Date.now()}.md`, answer);
    throw new Error("The audit stopped before its decision");
  }
  writeFileSync(file, answer);
  console.log(answer);
} else if (command === "edit") {
  const base = need("base");
  const audited = need("audit");
  const next = need("next");
  mkdirSync(`${root}/${next}`, { recursive: true });
  const file = `${root}/${next}/editor.md`;
  if (existsSync(file)) throw new Error("This variant already has an Editor's answer");
  const sample = casesOf(base).find((run) => run.canonical);
  const prompt = LOOP_EDITOR(
    [
      `Действующий чемпион: ${base}. Твоя версия будет ${next}, поверх ${base}.`,
      "",
      "АУДИТ АРБИТРА — ВЛАДЕЛЬЦА ПРОДУКТА",
      readFileSync(`${root}/${audited}/audit.md`, "utf8"),
      "",
      "ИСТОРИЯ ИТЕРАЦИЙ",
      historyText(),
      "",
      "ДЕЙСТВУЮЩИЕ БРИФЫ (чемпион)",
      `=== orchestrator (решение и начало сказки) ===\n${INTENT_INSTRUCTIONS}`,
      `=== author (автор сказки) ===\n${STORY_SYSTEM}`,
      `=== запрос автору (user) ===\n${storyPrompt("{…данные…}")}`,
      "",
      "ИСХОДНЫЙ КОД ПУТИ ОТ СОГЛАСИЯ ДО СКАЗКИ (чемпион)",
      ...["src/lib/story-intent.server.ts", "src/lib/story-brief.ts", "src/lib/world-context.ts", "src/lib/storycraft.ts", "src/lib/story-generation.server.ts"].map(source),
      "",
      "ОБРАЗЕЦ ДАННЫХ, КОТОРЫЕ ПОЛУЧИЛ АВТОР (один из разговоров)",
      sample?.canonical ?? "(нет)",
      "",
      "РЕШЕНИЯ ВЛАДЕЛЬЦА И ПРОШЛЫЕ ОПЫТЫ ДО ЭТОГО ЦИКЛА",
      readFileSync(need("decisions"), "utf8"),
    ].join("\n"),
  );
  writeFileSync(file, "");
  const answer = await ask(EVENING_MODELS.editor, prompt.system, prompt.user, 24000);
  writeFileSync(file, answer);
  writeFileSync(
    `${root}/${next}/meta.json`,
    JSON.stringify({ base, summary: marked(answer, "SUMMARY") ?? "(Редактор не дал итога)" }, null, 2),
  );
  console.log(answer);
} else if (command === "apply") {
  const answer = readFileSync(`${root}/${need("next")}/editor.md`, "utf8");
  const author = marked(answer, "BRIEF author");
  const orchestrator = marked(answer, "BRIEF orchestrator");
  if (author) setBrief("src/lib/storycraft.ts", "STORYCRAFT_SYSTEM", author);
  if (orchestrator) setBrief("src/lib/story-intent.server.ts", "INTENT_INSTRUCTIONS", orchestrator);
  console.log(JSON.stringify({ author: Boolean(author), orchestrator: Boolean(orchestrator), engineering: Boolean(marked(answer, "ENGINEERING")) }));
} else if (command === "summary") summary();
else throw new Error("Commands: cases, duel, audit, edit, apply, summary");
process.exit(0);
