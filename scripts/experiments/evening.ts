// One test evening on the production path: the live voice, the orchestrator and the
// author are the real ones, called through the app's own builders. Only the child is
// played by a model, and three judges read the result. Reads the account, writes nothing
// to it: no call is registered, no request or story saved, no speech stored.
//
// Usage: bun scripts/experiments/evening.ts --account <user id> --out <dir> --name <run>
//        add --judges-only to re-judge a saved run without replaying the evening.
import { createClient } from "@supabase/supabase-js";
import { streamMessage } from "@lovable.dev/ai-gateway";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { readVoiceContext, voiceSessionBrief } from "../../src/lib/child-voice.server";
import {
  connectYandexRealtime,
  openSocket,
  type RealtimeEvent,
  type RealtimeSocket,
} from "../../src/lib/yandex-realtime.server";
import {
  SCENE_STEP_NOTE,
  quietNudge,
  OPENING_FROM_BRIEF,
  STORY_OFFER_NUDGE,
  stepNote,
  familiarStart,
  storyOfferDue,
} from "../../src/lib/child-conversation";
import { assessStoryIntent } from "../../src/lib/story-intent.server";
import { prepareStoryBrief } from "../../src/lib/story-brief";
import {
  dialogueTurns,
  storyConfirmation,
  type DialogueLine,
  type StoryIntent,
} from "../../src/lib/sphere-story";
import {
  STORY_SYSTEM,
  storyCanonical,
  storyPrompt,
  storyRequest,
} from "../../src/lib/story-generation.server";
import { parseProse, storyText } from "../../src/lib/storycraft";
import { firstClosedScene } from "../../src/lib/story-stream";
import { worldSchema } from "../../src/lib/world-schema";
import { withoutStressMarks } from "../../src/lib/child-phonetics";
import { EVENING_LIMITS, EVENING_MODELS, assertTestModel } from "./policy";
import {
  ARBITER_JUDGE,
  CHILD_JUDGE,
  CHILD_VOICE,
  SCREENWRITER_JUDGE,
  type EveningText,
} from "./judges";

const arg = (name: string) => {
  const at = process.argv.indexOf(`--${name}`);
  return at < 0 ? undefined : process.argv[at + 1];
};
const account = arg("account");
const out = arg("out") ?? "/mnt/documents/evenings";
const name = arg("name") ?? `evening-${new Date().toISOString().slice(0, 16).replace(/[:T]/gu, "-")}`;
const judgesOnly = process.argv.includes("--judges-only");
// The talk alone, to check a change to the conversation without paying for a tale.
const dialogueOnly = process.argv.includes("--dialogue-only");
mkdirSync(out, { recursive: true });
const stateFile = `${out}/${name}.json`;

type Run = {
  name: string;
  startedAt: string;
  child: EveningText["child"];
  given: { storyInterest: string | null; start: string; storyShape: unknown; opening: string };
  log: { speaker: "sphere" | "child" | "director" | "unheard"; text: string; ms?: number }[];
  dialogue: DialogueLine[];
  decision?: StoryIntent;
  timings: Record<string, number>;
  brief?: { handoff: string; waiting: string[] };
  story?: { raw: string; plan: string; title: string; scenes: { title: string; text: string }[] };
  judges: Record<string, { model: string; text: string }>;
  notes: string[];
};

for (const model of Object.values(EVENING_MODELS)) assertTestModel(model);

// One model answer, read to its end; no retry and no fallback model.
async function ask(model: (typeof EVENING_MODELS)[keyof typeof EVENING_MODELS], system: string, user: string, maxTokens: number) {
  const stream = await streamMessage(
    { model, max_tokens: maxTokens, system, messages: [{ role: "user", content: user }] },
    { maxRetries: 0 },
  );
  let text = "";
  for await (const raw of stream) {
    const event = raw as { type?: string; delta?: { type?: string; text?: string } };
    if (event.type === "content_block_delta" && event.delta?.type === "text_delta")
      text += event.delta.text ?? "";
  }
  // An answer cut off by its own reasoning is a failed call, never a silent child.
  if (!text.trim()) throw new Error(`Empty answer from ${model}`);
  return text.trim();
}

const save = (run: Run) => writeFileSync(stateFile, JSON.stringify(run, null, 2));

async function playEvening(owner: string): Promise<Run> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !key) throw new Error("Database access is not configured");
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const rows = async (table: string, columns: string, order: string) => {
    const { data, error } = await admin.from(table).select(columns).eq("user_id", owner).order(order);
    if (error) throw new Error(`Cannot read ${table}`);
    return (data ?? []) as unknown as Record<string, unknown>[];
  };
  // The account's world exactly as the app's own read returns it, assembled read-only.
  async function readUniverse() {
    const [profile] = await rows("child_profiles", "data,onboarding_complete", "user_id");
    if (!profile) return null;
    const [tags, voice, stories] = await Promise.all([
      rows("knowledge_tags", "key,category,text,deleted,source,added_at,updated_at", "updated_at"),
      rows("voice_profiles", "data", "user_id"),
      rows("stories", "data,position", "position"),
    ]);
    return {
      child: profile["data"],
      onboardingComplete: profile["onboarding_complete"],
      knowledge: tags.map((tag) => ({
        key: tag["key"],
        category: tag["category"],
        text: tag["text"],
        deleted: tag["deleted"],
        source: tag["source"],
        addedAt: tag["added_at"],
      })),
      voice: voice[0]?.["data"] ?? { status: "none" },
      stories: stories.map((story) => story["data"]),
      characters: [],
      locations: [],
      artifacts: [],
      memory: [],
      lastGeneratedAt: null,
      job: null,
    };
  }
  const reader = new Proxy(admin, {
    get(target, property) {
      if (property === "rpc")
        return async (routine: string) => {
          if (routine !== "read_universe") throw new Error(`A test evening never calls ${routine}`);
          return { data: await readUniverse(), error: null };
        };
      const value = Reflect.get(target, property) as unknown;
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  const memory = await readVoiceContext(reader as never, owner);
  const stored = await readUniverse();
  if (!memory.child || !stored) throw new Error("The account has no child profile");
  const world = worldSchema.parse(stored);
  const runID = crypto.randomUUID();
  const { opening, instructions } = voiceSessionBrief(memory, runID, Date.now());
  const child = {
    name: memory.child.name,
    age: memory.child.age,
    interests: memory.reality?.interests ?? [],
  };
  const start = familiarStart(memory.storiesTold, memory.lastStart).name;
  const run: Run = {
    name,
    startedAt: new Date().toISOString(),
    child,
    given: {
      storyInterest: memory.storyInterest ?? null,
      start,
      storyShape: memory.storyShape,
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
    const stepped = new Set<number>();
    // The relay names the next step once a reply is complete, once per child turn.
    const nextStep = (turns: number) => {
      if (stepped.has(turns)) return null;
      stepped.add(turns);
      const step = stepNote(opening.kind, turns);
      if (step === "equipment") nudged.push(turns);
      if (step) direct(step === "scene" ? SCENE_STEP_NOTE : STORY_OFFER_NUDGE, false);
      return step;
    };
    nextStep(0);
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
                ? [`${line.speaker === "sphere" ? "Сфера" : child.name}: ${line.text}`]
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
      socket?.send(JSON.stringify({ type: "response.create" }));
      const snapshot = dialogueTurns(lines).slice(-40);
      const began = Date.now();
      const [answer, decision] = await Promise.all([
        reply(),
        assessStoryIntent(snapshot, new AbortController().signal, runID, previousSpeech),
      ]);
      run.timings[`intent_turn_${turn}_ms`] = Date.now() - began;
      if (storyConfirmation(snapshot, decision)) {
        // The reply to the consenting turn is never voiced: the bridge follows.
        if (answer.text) run.log.push({ speaker: "unheard", text: answer.text });
        run.decision = decision;
        run.dialogue = snapshot;
        break;
      }
      if (answer.status === "completed" && answer.text) heard(answer.text, answer.ms);
      else run.notes.push(`Ответ Сферы на реплику ${turn} не прозвучал (${answer.status}).`);
      const step = nextStep(turn);
      if (!step && storyOfferDue(decision.ripe, turn, nudged)) {
        nudged.push(turn);
        direct(STORY_OFFER_NUDGE, false);
      }
    }
  } finally {
    session.close();
  }
  if (!run.dialogue.length) run.dialogue = dialogueTurns(lines);
  save(run);
  if (!run.decision) {
    run.notes.push("Согласие на сказку не получено: сказка не писалась.");
    return run;
  }
  if (dialogueOnly) {
    run.brief = { handoff: run.decision.handoff, waiting: run.decision.waiting };
    save(run);
    return run;
  }
  const brief = prepareStoryBrief(
    run.dialogue,
    run.decision.handoff,
    run.decision.waiting,
    previousSpeech,
    run.decision,
    child.name,
    { interest: memory.storyInterest ?? null, start },
  );
  run.brief = { handoff: brief.handoff, waiting: brief.waiting };
  save(run);
  // The interests a real evening would have saved from this talk are not extracted here.
  const canonical = storyCanonical(world, brief, [], memory.parentNotes, memory.voiceNotes, Date.now());
  const began = Date.now();
  const stream = await streamMessage(storyRequest(STORY_SYSTEM, storyPrompt(canonical)), {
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

async function judge(run: Run) {
  const evening = eveningText(run);
  const roadWords = words([evening.handoff, ...evening.waiting].join(" "));
  const facts = {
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
      text: await ask(EVENING_MODELS.screenwriter, prompt.system, prompt.user, 9000),
    };
    save(run);
  }
  if (!run.judges["arbiter"]) {
    const prompt = ARBITER_JUDGE(
      evening,
      { child: run.judges["child"].text, screenwriter: run.judges["screenwriter"].text },
      facts,
    );
    run.judges["arbiter"] = {
      model: EVENING_MODELS.arbiter,
      text: await ask(EVENING_MODELS.arbiter, prompt.system, prompt.user, 9000),
    };
    save(run);
  }
  return facts;
}

function report(run: Run, facts: Record<string, unknown>) {
  const speaker = { sphere: "**Сфера:**", child: `**${run.child.name}:**`, director: "_Указание Сфере:_", unheard: "_Не прозвучало (сказка уже началась):_" };
  return [
    `# Тестовый вечер «${run.name}»`,
    "",
    `Ребёнок: ${run.child.name}, ${run.child.age} лет. Ребёнка в разговоре играла модель; голос Сферы, оркестратор и автор — боевые.`,
    `Вектор вечера: ${run.given.storyInterest ?? "—"}. Знакомое место: ${run.given.start}. Первая реплика: ${run.given.opening === "parent" ? "с новости от взрослых" : "сразу со сцены"}.`,
    ...(run.notes.length ? ["", ...run.notes.map((note) => `> ${note}`)] : []),
    "",
    "## Разговор",
    "",
    ...run.log.map((line) => `${speaker[line.speaker]} ${line.text}\n`),
    "## Переход",
    "",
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
    ...(["child", "screenwriter", "arbiter"] as const).flatMap((role) => [
      `## ${{ child: "Отзыв ребёнка", screenwriter: "Разбор сценариста", arbiter: "Решение арбитра" }[role]}`,
      "",
      "```json",
      run.judges[role]?.text ?? "(нет)",
      "```",
      "",
    ]),
  ].join("\n");
}

let run: Run;
if (judgesOnly) {
  if (!existsSync(stateFile)) throw new Error("No saved evening with this name");
  run = JSON.parse(readFileSync(stateFile, "utf8")) as Run;
} else {
  if (!account) throw new Error("Name the account: --account <user id>");
  if (existsSync(stateFile)) throw new Error("This run exists: choose another --name or use --judges-only");
  run = await playEvening(account);
}
if (dialogueOnly) {
  console.log(JSON.stringify({ log: run.log, brief: run.brief, notes: run.notes }, null, 1));
  process.exit(0);
}
const facts = await judge(run);
writeFileSync(`${out}/${name}.md`, report(run, facts));
console.log(JSON.stringify({ report: `${out}/${name}.md`, turns: facts.childTurns, story: run.story?.title ?? null, timings: run.timings }));
process.exit(0);
