// Offline only: repackage a saved evening, never invoke the app or a model.
import { readFileSync, writeFileSync } from "node:fs";

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error("Usage: bun scripts/experiments/export-evening-eval.mjs <saved-run.json> <results.json>");
const run = JSON.parse(readFileSync(input, "utf8"));
const text = run.judges.arbiter.text;
const start = text.indexOf("{");
const end = text.lastIndexOf("}");
if (start < 0 || end < start) throw new Error("Missing arbiter JSON");
const arbiter = JSON.parse(text.slice(start, end + 1));
if (typeof arbiter.pass !== "boolean") throw new Error("Missing pass verdict");
const report = {
  title: `Проверка вечера ${run.name}`,
  summary: `Один вечер. Понятно / интересно, из 10: ${JSON.stringify(arbiter.scores)}. Порог — не ниже 9 во всех шести оценках и отсутствие тяжёлых причин. ${arbiter.summary}`,
  limitations: [
    "Ребёнка и читателей играли модели; это не отзыв живого ребёнка.",
    "Проверялись производственные инструкции и генерация текста, не микрофон и звучание на телефоне.",
    "Новый разговор отличается от предыдущего: это исследовательская проверка, не парное сравнение и не доказательство устранения каждой двусмысленности.",
    "Расход токенов и списание кредитов не измерены; затраты читателей и Редактора неизвестны.",
    "Исходные оценки, тексты и имена моделей сохранены в приложенном исходном JSON; модельные замечания не считаются фактами автоматически.",
  ],
  runs: [{
    id: run.name,
    label: "Один новый вечер после трёх согласованных правок",
    command: `bun scripts/experiments/export-evening-eval.mjs ${input} ${output}`,
    evidence: "Существующий стенд: живые модели Морфея, оркестратора и автора; профиль Антона только читается, прошлые вечера берутся из отдельной памяти стенда. Экспорт выполнен без новых модельных вызовов.",
    expectedCaseIds: [run.name],
    results: [{
      caseId: run.name,
      status: arbiter.pass ? "passed" : "failed",
      reason: arbiter.summary,
      input: { child: run.child, given: run.given },
      output: { dialogue: run.log, decision: run.decision, story: run.story, judges: run.judges, timings: run.timings },
    }],
  }],
};
writeFileSync(output, JSON.stringify(report, null, 2), { flag: "wx" });