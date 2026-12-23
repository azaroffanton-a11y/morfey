// One test evening on the production path: the live voice, the orchestrator, memory
// extraction and the author are the real ones, called through the app's own builders.
// Only the child is played by a model. By default three judges read the result and the
// Editor plans the change; --no-judges saves the full evening without those model calls.
// Reads the account and writes nothing to it. Everything a real evening would
// have saved (the talk, what the child told, the request, the tale) goes to the bench's
// own ledger and is laid over the account for the next evening of the same series, one
// evening a day, so a series behaves like consecutive real evenings.
//
// Usage: bun scripts/experiments/evening.ts --account <user id> --name <run>
//        [--series <name>] [--day <n>] [--owner-review <file>] [--out <dir>]
//        --no-judges saves the evening text and measurements without any judge calls.
//        --judges-only re-reads a saved run with the current judges (old verdicts kept
//        under the report name given by --as).
//        --story-from <run> keeps that run's talk, memory and transition and has today's
//        author write the tale again under --name: a comparison on the same request.
//        Add --clean-author-context --no-judges for B: reassess only the saved talk's
//        direction, keeping A's exact canonical personalization and spoken bridge.
import { streamMessage } from "@lovable.dev/ai-gateway";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { voiceMemory, voiceSessionBrief } from "../../src/lib/child-voice.server";
import { extractVoiceMemory } from "../../src/lib/knowledge.server";
import { extractStoryMetadata } from "../../src/lib/story-metadata.server";
import { SPHERE_CONVERSATION } from "../../src/lib/child-voice";
import {
  connectYandexRealtime,
  openSocket,
  type RealtimeEvent,
  type RealtimeSocket,
} from "../../src/lib/yandex-realtime.server";
import {
  INVITE_STEP_NOTE,
  quietNudge,
  OPENING_FROM_BRIEF,
  storyOfferDue,
} from "../../src/lib/child-conversation";
import { assessStoryIntent, intentEvening, INTENT_INSTRUCTIONS } from "../../src/lib/story-intent.server";
import { prepareStoryBrief } from "../../src/lib/story-brief";
import {
  dialogueTurns,
  type DialogueLine,
  type StoryIntent,
} from "../../src/lib/sphere-story";
import {
  STORY_SYSTEM,
  describedStory,
  storyCanonical,
  storyPrompt,
  storyRequest,
} from "../../src/lib/story-generation.server";
import { metadataSchema, parseProse, storyText } from "../../src/lib/storycraft";
import { firstClosedScene } from "../../src/lib/story-stream";
import { withoutStressMarks } from "../../src/lib/child-phonetics";
import { EVENING_LIMITS, EVENING_MODELS, TEST_MODELS, assertTestModel, testAuthor } from "./policy";
import { ask, readAccount } from "./bench";
import {
  ARBITER_JUDGE,
  CHILD_JUDGE,
  CHILD_VOICE,
  EDITOR_BRIEF,
  SCREENWRITER_JUDGE,
  judgement,
  scoreTable,
  type EveningText,
} from "./judges";
import { DAY_MS, appendLedger, readLedger, withBenchEvenings, type BenchEvening } from "./ledger";
import { eveningTurn } from "./evening-turn";

const arg = (name: string) => {
  const at = process.argv.indexOf(`--${name}`);
  return at < 0 ? undefined : process.argv[at + 1];
};
const account = arg("account");
const out = arg("out") ?? "/mnt/documents/evenings";
const name = arg("name") ?? `evening-${new Date().toISOString().slice(0, 16).replace(/[:T]/gu, "-")}`;
const judgesOnly = process.argv.includes("--judges-only");
const noJudges = process.argv.includes("--no-judges");
const author = testAuthor(arg("author"));
if (judgesOnly && noJudges) throw new Error("--judges-only and --no-judges cannot be combined");
// A series is a run of consecutive bench evenings that remember each other.
const series = arg("series") ?? "main";
const ledgerFile = `/mnt/documents/.lovable/evenings/${account ?? "none"}-${series}.json`;
// How the owner read earlier evenings: calibrates the arbiter's strictness.
const ownerReviewFile = arg("owner-review");
const ownerReview = ownerReviewFile ? readFileSync(ownerReviewFile, "utf8").slice(0, 20_000) : "";
// The report name of a re-reading, so earlier verdicts stay beside it.
const reportName = arg("as") ?? name;
// The talk alone, to check a change to the conversation without paying for a tale.
const dialogueOnly = process.argv.includes("--dialogue-only");
// A saved evening whose request is written again by today's author.
const storyFrom = arg("story-from");
const cleanAuthorContext = process.argv.includes("--clean-author-context");
if (cleanAuthorContext && (!storyFrom || !noJudges || judgesOnly || dialogueOnly))
  throw new Error("Clean author comparison needs --story-from and --no-judges only");
mkdirSync(out, { recursive: true });
const stateFile = `${out}/${name}.json`;

type Run = {
  name: string;
  startedAt: string;
  child: EveningText["child"];
  given: { storyInterest: string | null; opening: string };
  // What this evening left in the bench's memory for the next one.
  recorded?: { series: string; day: number; earlier: number; interests: string[]; facts: string[]; summary: string };
  log: { speaker: "sphere" | "child" | "director" | "unheard"; text: string; ms?: number }[];
  dialogue: DialogueLine[];
  decision?: StoryIntent;
  timings: Record<string, number>;
  brief?: { handoff: string; waiting: string[] };
  story?: { raw: string; plan: string; title: string; scenes: { title: string; text: string }[] };
  judges: Record<string, { model: string; text: string }>;
  notes: string[];
  authorInput?: { system: string; canonical: string; model: (typeof TEST_MODELS.authors)[number] };
};

for (const model of Object.values(EVENING_MODELS)) assertTestModel(model);

// A re-reading keeps its verdicts in a file of its own, beside the evening's first reading.
const save = (run: Run) =>
  writeFileSync(
    reportName === name ? stateFile : `${out}/${reportName}.json`,
    JSON.stringify(run, null, 2),
  );

async function playEvening(owner: string): Promise<Run> {
  const stored = await readAccount(owner);
  const earlier = readLedger(ledgerFile);
  // The series' clock: each evening is the day after the previous one.
  const day = Number(arg("day") ?? (earlier.length ? (earlier.at(-1)?.day ?? 0) + 1 : 0));
  const clock = () => Date.now() + day * DAY_MS;
  const sources = withBenchEvenings(stored, earlier);
  const memory = voiceMemory(sources);
  if (!memory.child || !sources.world) throw new Error("The account has no child profile");
  const world = sources.world;
  const runID = crypto.randomUUID();
  const { opening, instructions } = voiceSessionBrief(memory, runID, clock());
  const child = {
    name: memory.child.name,
    age: memory.child.age,
    interests: memory.reality?.interests ?? [],
  };
  const run: Run = {
    name,
    startedAt: new Date().toISOString(),
    child,
    given: {
      storyInterest: memory.storyInterest ?? null,
      opening: opening.kind,
    },
    log: [],
    dialogue: [],
    timings: {},
    judges: {},
    notes: [],
  };
  const previousSpeech = [
    ...memory.recentDialogue.flatMap((call) =>
      call.lines.filter((line) => line.role === "assistant").map((line) => line.text),
    ),
    ...memory.recentTransitions,
  ];

  let socket: RealtimeSocket | undefined;
  const session = await connectYandexRealtime({ instructions }, async (address, secret) => {
    socket = await openSocket(address, secret);
    return socket;
  });
  const events = session[Symbol.asyncIterator]();
  const within = <T>(work: Promise<T>, ms: number, what: string) =>
    Promise.race([
      work,
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`${what} timed out`)), ms)),
    ]);
  async function until(type: RealtimeEvent["type"]) {
    for (;;) {
      const { value, done } = await within(events.next(), 60_000, type);
      if (done || value.type === "closed") throw new Error("The live voice closed the call");
      if (value.type === type) return value;
    }
  }
  // One whole reply of the live voice, as the relay hears it.
  async function reply() {
    const began = Date.now();
    let text = "";
    for (;;) {
      const { value, done } = await within(events.next(), 60_000, "reply");
      if (done || value.type === "closed") throw new Error("The live voice closed the call");
      if (value.type === "reply.text") text += withoutStressMarks(value.delta);
      if (value.type === "reply.done")
        return { text: text.trim(), status: value.status, ms: Date.now() - began };
    }
  }
  const lines: DialogueLine[] = [];
  const heard = (text: string, ms: number) => {
    lines.push({ role: "assistant", text: ` ${text}` });
    run.log.push({ speaker: "sphere", text, ms });
  };
  const direct = (content: string, respond: boolean) => {
    run.log.push({ speaker: "director", text: content });
    session.direct(content, respond);
  };
  try {
    await until("ready");
    direct(opening.command, true);
    let first = await reply();
    if (first.status !== "completed" || !first.text) {
      run.notes.push("Первая реплика сорвалась, запрошена повторно.");
      direct(OPENING_FROM_BRIEF, true);
      first = await reply();
    }
    heard(first.text, first.ms);
    const facts = (memory.reality?.facts ?? []).slice(0, 24);
    let quiet = 0;
    const nudged: number[] = [];
    for (let turn = 0; turn < EVENING_LIMITS.childTurns; ) {
      const said = (
        await ask(
          EVENING_MODELS.childVoice,
          CHILD_VOICE(child, facts),
          // Reply by reply, silences included: merged turns would hide which words
          // the child is answering now.
          run.log
            .flatMap((line) =>
              line.speaker === "sphere" || line.speaker === "child"
                ? [`${line.speaker === "sphere" ? "Морфей" : child.name}: ${line.text}`]
                : [],
            )
            .join("\n"),
          1500,
        )
      ).replace(/^["«]|["»]$/gu, "");
      if (/^\(молчит\)$/u.test(said)) {
        run.log.push({ speaker: "child", text: "(молчит)" });
        if (quiet >= EVENING_LIMITS.quietNudges) {
          run.notes.push("Ребёнок замолчал: разговор закончился без сказки.");
          break;
        }
        direct(quietNudge(quiet), true);
        quiet++;
        const next = await reply();
        heard(next.text, next.ms);
        continue;
      }
      quiet = 0;
      turn++;
      lines.push({ role: "user", text: `${said} ` });
      run.log.push({ speaker: "child", text: said });
      // The child's words reach the live voice as his own line, the way recognised
      // speech does; here they are typed, not spoken.
      socket?.send(
        JSON.stringify({
          type: "conversation.item.create",
          item: { type: "message", role: "user", content: [{ type: "input_text", text: said }] },
        }),
      );
      const snapshot = dialogueTurns(lines).slice(-40);
      const began = Date.now();
      const { answer, decision } = await eveningTurn(
        snapshot,
        () => assessStoryIntent(snapshot, new AbortController().signal, runID, undefined, intentEvening(memory)),
        () => {
          socket?.send(JSON.stringify({ type: "response.create" }));
          return reply();
        },
      );
      run.timings[`intent_turn_${turn}_ms`] = Date.now() - began;
      if (answer === null) {
        // No live reply was requested: the bridge and author follow consent.
        run.decision = decision;
        run.dialogue = snapshot;
        break;
      }
      if (answer.status === "completed" && answer.text) heard(answer.text, answer.ms);
      else run.notes.push(`Ответ Морфея на реплику ${turn} не прозвучал (${answer.status}).`);
      if (storyOfferDue(decision.ripe, turn, nudged)) {
        nudged.push(turn);
        direct(INVITE_STEP_NOTE, false);
      }
    }
  } finally {
    session.close();
  }
  if (!run.dialogue.length) run.dialogue = dialogueTurns(lines);
  save(run);
  if (dialogueOnly) {
    if (run.decision) run.brief = { handoff: run.decision.handoff, waiting: run.decision.waiting };
    save(run);
    return run;
  }
  // What the child told about himself is saved before the tale is written, as in a real
  // evening: the same reading of the talk, kept in the ledger instead of the account.
  const transcript = run.dialogue.map((line) => ({ role: line.role, text: line.text }));
  const told = await extractVoiceMemory(
    transcript,
    world,
    memory.voiceNotes.map((note) => ("about" in note && note.about ? note.about : note.statements)),
  ).catch(() => {
    run.notes.push("Память разговора не разобрана: вечер записан без новых сведений.");
    return { tags: [], contextNotes: [] };
  });
  const evening: BenchEvening = {
    name,
    day,
    at: new Date(clock()).toISOString(),
    session: { id: runID, lines: transcript, contextNotes: told.contextNotes },
    openingInterest: memory.storyInterest ?? null,
    tags: told.tags,
  };
  const record = () => {
    appendLedger(ledgerFile, evening);
    run.recorded = {
      series,
      day,
      earlier: earlier.length,
      interests: told.tags.filter((tag) => tag.category === "interest").map((tag) => tag.text),
      facts: told.tags.filter((tag) => tag.category !== "interest").map((tag) => tag.text),
      summary: evening.story?.summary ?? "",
    };
    save(run);
  };
  if (!run.decision) {
    run.notes.push("Согласие на сказку не получено: сказка не писалась.");
    record();
    return run;
  }
  const brief = prepareStoryBrief(
    run.dialogue,
    run.decision.handoff,
    run.decision.waiting,
    previousSpeech,
    run.decision,
    child.name,
    { interest: memory.storyInterest ?? null },
  );
  run.brief = { handoff: brief.handoff, waiting: brief.waiting };
  evening.brief = brief;
  save(run);
  // The author reads the account as it stands once tonight's talk is saved.
  const tonight = withBenchEvenings(stored, [...earlier, evening]);
  const settled = voiceMemory(tonight);
  if (!tonight.world) throw new Error("The account has no child profile");
  const canonical = storyCanonical(
    tonight.world,
    brief,
    clock(),
  );
  const { prose, parsed } = await writeTale(run, canonical);
  // The tale's description, as the real save attaches it: the next evening avoids
  // repeating this one by its summary.
  const described = await extractStoryMetadata(prose).catch(() => metadataSchema.parse({}));
  evening.story = describedStory(parsed, described);
  record();
  return run;
}

// The author's one pass over a request, kept on the run as delivered.
async function writeTale(run: Run, canonical: Parameters<typeof storyPrompt>[0]) {
  run.authorInput = { system: STORY_SYSTEM, canonical, model: author };
  save(run);
  const began = Date.now();
  const stream = await streamMessage({ ...storyRequest(STORY_SYSTEM, storyPrompt(canonical)), model: author }, {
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
  save(run);
  return { prose, parsed };
}

// The same evening up to the request, written again by today's author. The talk, what the
// child told and the transition are the saved ones; nothing is added to the series memory.
async function rewriteTale(owner: string, from: string): Promise<Run> {
  const source = JSON.parse(readFileSync(`${out}/${from}.json`, "utf8")) as Run;
  if (cleanAuthorContext) {
    if (!source.authorInput || !source.decision || !source.brief || !source.dialogue.length)
      throw new Error("A must contain its exact author input, confirmed talk and bridge");
    if (existsSync(stateFile)) throw new Error("Choose a new B name; never overwrite an outcome");
    if (source.authorInput.model !== author) throw new Error("A and B must use the same author");
    const canonical = JSON.parse(source.authorInput.canonical) as Record<string, unknown>;
    const current = canonical["currentStory"] as { spokenBridge?: string[] } | null;
    if (!current || !Array.isArray(current.spokenBridge))
      throw new Error("A must contain its exact spoken bridge");
    const decision = await assessStoryIntent(
      source.dialogue, new AbortController().signal, crypto.randomUUID(), undefined,
      { childAge: source.child.age, childName: source.child.name },
    );
    if (!decision.direction?.trim()) throw new Error("B direction is missing; do not buy a tale");
    const brief = prepareStoryBrief(
      source.dialogue, source.brief.handoff, source.brief.waiting, [], decision, source.child.name,
    );
    // The newly generated handoff is deliberately ignored. A's complete bridge wins.
    canonical["currentStory"] = { direction: brief.direction, spokenBridge: current.spokenBridge };
    const { story: _story, recorded: _recorded, ...kept } = source;
    const run: Run = {
      ...kept, name, startedAt: new Date().toISOString(), decision, timings: {}, judges: {},
      notes: [...source.notes, `Вариант Б: разговор, память и переход из «${from}»; автору только direction вместо диалога.`],
    };
    save(run);
    await writeTale(run, JSON.stringify(canonical));
    return run;
  }
  if (source.authorInput) {
    if (source.authorInput.system !== STORY_SYSTEM)
      throw new Error("The saved prompt differs; this would not be a same-brief comparison");
    const { story: _story, recorded: _recorded, ...kept } = source;
    const run: Run = {
      ...kept,
      name,
      startedAt: new Date().toISOString(),
      timings: {},
      judges: {},
      notes: [...source.notes, `Точное задание автора и разговор взяты из вечера «${from}».`],
    };
    await writeTale(run, source.authorInput.canonical);
    return run;
  }
  const ledger = readLedger(ledgerFile);
  const at = ledger.findIndex((evening) => evening.name === from);
  const saved = ledger[at];
  if (!saved?.brief) throw new Error(`The series holds no request for ${from}`);
  const { story: _told, ...evening } = saved;
  const tonight = withBenchEvenings(await readAccount(owner), [...ledger.slice(0, at), evening]);
  const settled = voiceMemory(tonight);
  if (!tonight.world) throw new Error("The account has no child profile");
  const { story: _story, recorded: _recorded, ...kept } = source;
  const run: Run = {
    ...kept,
    name,
    startedAt: new Date().toISOString(),
    timings: {},
    judges: {},
    notes: [...source.notes, `Разговор, память и переход взяты из вечера «${from}»; заново написана только сказка.`],
  };
  await writeTale(
    run,
    storyCanonical(
      tonight.world,
      saved.brief,
      Date.parse(saved.at),
    ),
  );
  return run;
}

const words = (text: string) => text.split(/\s+/u).filter(Boolean).length;

function eveningText(run: Run): EveningText {
  return {
    child: run.child,
    dialogue: run.log.flatMap((line) =>
      line.speaker === "sphere" || line.speaker === "child"
        ? [{ speaker: line.speaker, text: line.text }]
        : [],
    ),
    handoff: run.brief?.handoff ?? "",
    waiting: run.brief?.waiting ?? [],
    story: run.story ? { title: run.story.title, scenes: run.story.scenes } : null,
  };
}

function eveningFacts(run: Run) {
  const evening = eveningText(run);
  const roadWords = words([evening.handoff, ...evening.waiting].join(" "));
  return {
    childPlayedByModel: true,
    childTurns: evening.dialogue.filter((line) => line.speaker === "child" && line.text !== "(молчит)").length,
    childSilences: evening.dialogue.filter((line) => line.text === "(молчит)").length,
    sphereWordsPerReply: evening.dialogue
      .filter((line) => line.speaker === "sphere")
      .map((line) => words(line.text)),
    roadWords,
    // About 1.75 words a second with the pauses between stretches (measured earlier).
    roadSecondsEstimated: Math.round(roadWords / 1.75),
    firstSceneWrittenAfterSeconds:
      run.timings["first_scene_ms"] === undefined ? null : Math.round(run.timings["first_scene_ms"] / 1000),
    storyWords: run.story ? words(run.story.scenes.map((scene) => scene.text).join(" ")) : 0,
    scenes: run.story?.scenes.length ?? 0,
    notes: run.notes,
  };
}

async function judge(run: Run) {
  const evening = eveningText(run);
  const facts = eveningFacts(run);
  if (!run.judges["child"]) {
    const prompt = CHILD_JUDGE(evening);
    run.judges["child"] = {
      model: EVENING_MODELS.childJudge,
      text: await ask(EVENING_MODELS.childJudge, prompt.system, prompt.user, 5000),
    };
    save(run);
  }
  if (!run.judges["screenwriter"]) {
    const prompt = SCREENWRITER_JUDGE(evening);
    run.judges["screenwriter"] = {
      model: EVENING_MODELS.screenwriter,
      // The inventory and the law table are long, and reasoning shares this budget.
      text: await ask(EVENING_MODELS.screenwriter, prompt.system, prompt.user, 24000),
    };
    save(run);
  }
  if (!run.judges["arbiter"]) {
    const prompt = ARBITER_JUDGE(
      evening,
      { child: run.judges["child"].text, screenwriter: run.judges["screenwriter"].text },
      facts,
      ownerReview,
    );
    run.judges["arbiter"] = {
      model: EVENING_MODELS.arbiter,
      text: await ask(EVENING_MODELS.arbiter, prompt.system, prompt.user, 20000),
    };
    save(run);
  }
  // The Editor plans only when the evening did not pass, from the briefs and notes the
  // service runs on today.
  if (!run.judges["editor"] && judgement(run.judges["arbiter"].text)?.["pass"] !== true) {
    const prompt = EDITOR_BRIEF(
      run.judges["arbiter"].text,
      {
        briefs: {
          "Разговор (живой голос)": SPHERE_CONVERSATION,
          "Подсказки оркестратора голосу": [INVITE_STEP_NOTE, quietNudge(0), quietNudge(1)].join("\n"),
          "Оркестратор: решение и переход к сказке": INTENT_INSTRUCTIONS,
          "Автор сказки": STORY_SYSTEM,
        },
        architecture: ["AGENTS.md", "src/lib/AGENTS.md", "scripts/experiments/README.md"]
          .map((file) => `--- ${file} ---\n${readFileSync(file, "utf8")}`)
          .join("\n\n"),
      },
      ownerReview,
    );
    run.judges["editor"] = {
      model: EVENING_MODELS.editor,
      text: await ask(EVENING_MODELS.editor, prompt.system, prompt.user, 20000),
    };
    save(run);
  }
  return facts;
}

function report(run: Run, facts: Record<string, unknown>) {
  const speaker = { sphere: "**Морфей:**", child: `**${run.child.name}:**`, director: "_Указание Морфею:_", unheard: "_Не прозвучало (сказка уже началась):_" };
  return [
    `# Тестовый вечер «${run.name}»`,
    "",
    `Ребёнок: ${run.child.name}, ${run.child.age} лет. Ребёнка в разговоре играла модель; голос Морфея, оркестратор и автор — боевые.`,
    `Вектор вечера: ${run.given.storyInterest ?? "—"}. Первая реплика: ${run.given.opening === "parent" ? "с новости от взрослых" : "сразу с затравки"}.`,
    run.recorded
      ? `Серия «${run.recorded.series}», день ${run.recorded.day + 1}; стенд помнил вечеров до этого: ${run.recorded.earlier}. Записано в память стенда: интересы — ${run.recorded.interests.join(", ") || "нет"}; факты — ${run.recorded.facts.join(", ") || "нет"}.`
      : "Этот вечер сыгран до того, как стенд начал вести собственную память.",
    ...(run.notes.length ? ["", ...run.notes.map((note) => `> ${note}`)] : []),
    "",
    ...(noJudges ? [] : ["## Итоги оценок", "", scoreTable(run.judges), ""]),
    "## Разговор",
    "",
    ...run.log.map((line) => `${speaker[line.speaker]} ${line.text}\n`),
    "## Переход",
    "",
    run.decision?.wonder?.thing
      ? `_Запись о чуде (ребёнок её не слышит): ${run.decision.wonder.thing} — ${run.decision.wonder.move} → ${run.decision.wonder.effect}; предел: ${run.decision.wonder.limit}_\n`
      : "_Записи о чуде нет._\n",
    run.brief?.handoff || "_(нет)_",
    "",
    ...(run.brief?.waiting ?? []).map((line, index) => `${index + 1}. ${line}\n`),
    "## План автора (ребёнок его не слышит)",
    "",
    run.story?.plan || "_(нет)_",
    "",
    `## Сказка: ${run.story?.title ?? "не написана"}`,
    "",
    ...(run.story?.scenes ?? []).map((scene) => `### ${scene.title}\n\n${scene.text}\n`),
    "## Измерения",
    "",
    "```json",
    JSON.stringify({ ...facts, timings: run.timings }, null, 2),
    "```",
    "",
    ...(noJudges
      ? []
      : (["child", "screenwriter", "arbiter", "editor"] as const).flatMap((role) => [
          `## ${{ child: "Отзыв ребёнка", screenwriter: "Разбор сценариста", arbiter: "Решение арбитра", editor: "План Редактора" }[role]}`,
          "",
          "```json",
          run.judges[role]?.text ?? "(нет)",
          "```",
          "",
        ])),
  ].join("\n");
}

let run: Run;
if (judgesOnly) {
  if (!existsSync(stateFile)) throw new Error("No saved evening with this name");
  // A re-reading asks every reader again; an interrupted one resumes from its own file.
  const reread = `${out}/${reportName}.json`;
  if (reportName !== name && existsSync(reread)) run = JSON.parse(readFileSync(reread, "utf8")) as Run;
  else {
    run = JSON.parse(readFileSync(stateFile, "utf8")) as Run;
    if (reportName !== name) run.judges = {};
  }
} else {
  if (!account) throw new Error("Name the account: --account <user id>");
  if (existsSync(stateFile)) throw new Error("This run exists: choose another --name or use --judges-only");
  run = storyFrom ? await rewriteTale(account, storyFrom) : await playEvening(account);
}
if (dialogueOnly) {
  console.log(JSON.stringify({ log: run.log, brief: run.brief, notes: run.notes }, null, 1));
  process.exit(0);
}
const facts = noJudges ? eveningFacts(run) : await judge(run);
writeFileSync(`${out}/${reportName}.md`, report(run, facts));
console.log(noJudges ? "Оценки агентов не запускались." : scoreTable(run.judges));
console.log(JSON.stringify({ report: `${out}/${reportName}.md`, turns: facts.childTurns, story: run.story?.title ?? null, timings: run.timings }));
process.exit(0);
