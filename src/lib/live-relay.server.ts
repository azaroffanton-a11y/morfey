import { createQuietInstructions } from "./quiet-instructions";
import { KNOWLEDGE_RULES } from "./knowledge";
import { authenticateParentRequest } from "./parent-chat.server";
import { readVoiceContext } from "./child-voice.server";
import { SPHERE_CONVERSATION, nameStressRule, voiceStartSchema } from "./child-voice";
import { dialogueTurns, storyConfirmation } from "./sphere-story";
import { appendVoiceLine, dropUnheardSpeech, type VoiceLine } from "./journal";
import {
  conversationDirection,
  familiarStart,
  lastTalk,
  daysAgo,
  SPHERE_OPENING,
  OPENING_FROM_BRIEF,
  sphereOpening,
  UNANSWERED_TURN_MS,
  UNANSWERED_TURN_NUDGE,
  CHILD_QUIET_NUDGE,
  quietContinuationDue,
  STORY_OFFER_NUDGE,
  storyOfferDue,
  CALLBACK_RELEASE_NUDGE,
  callbackReleaseDue,
} from "./child-conversation";
import { assessStoryIntent } from "./story-intent.server";
import { encodeStoryRequest, prepareStoryBrief } from "./story-brief";
import { createLiveSpeechQueue } from "./live-speech.server";
import { resolveChildGender, withoutStressMarks } from "./child-phonetics";
import { callerAudioFrame, orderedCallerAudio } from "./caller-audio";
import {
  connectYandexRealtime,
  type RealtimeEvent,
  type RealtimeSession,
} from "./yandex-realtime.server";

export type LiveSocket = {
  readonly readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  onMessage(handler: (data: unknown) => void): void;
  onClose(handler: () => void): void;
  onError(handler: () => void): void;
};

export type LiveExecutionContext = { waitUntil(task: Promise<unknown>): void };

type WorkerSocket = WebSocket & { accept(): void };
declare const WebSocketPair: { new (): { 0: WorkerSocket; 1: WorkerSocket } };
// `reply` names the live-voice reply a piece of the Sphere's text belongs to.
type Transcript = { role: "user" | "assistant"; text: string; reply?: string };

// What the caller reads when the talk cannot start or go on.
export const VOICE_PAGE_OUTDATED = "Сфера обновилась. Обновите страницу и коснитесь Сферы снова.";
export const VOICE_LINK_BROKEN = "Связь со Сферой сбилась. Коснитесь Сферы ещё раз.";
// One frame of caller audio from the browser: 16-bit mono PCM, well under a second.
export const CALLER_FRAME_BYTES = 64 * 1024;
// How long the opening may stay silent before the browser is told it was lost.
export const GREETING_LIMIT_MS = 10_000;

function base64(bytes: Uint8Array) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}

export function validateLiveUpgrade(
  request: Request,
  options: { allowMissingOrigin?: boolean } = {},
): Response | null {
  const origin = request.headers.get("origin");
  if (origin === null ? !options.allowMissingOrigin : origin !== new URL(request.url).origin) {
    return new Response("Voice connection origin rejected", { status: 403 });
  }
  if (request.method !== "GET" || request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
    return new Response("WebSocket required", { status: 426 });
  }
  return null;
}

function workerSocket(socket: WorkerSocket): LiveSocket {
  // Caller audio as ArrayBuffers rather than the standard default of Blobs.
  socket.binaryType = "arraybuffer";
  return {
    get readyState() {
      return socket.readyState;
    },
    send: (data) => socket.send(data),
    close: (code, reason) => socket.close(code, reason),
    onMessage: (handler) => socket.addEventListener("message", (event) => handler(event.data)),
    onClose: (handler) => socket.addEventListener("close", handler),
    onError: (handler) => socket.addEventListener("error", handler),
  };
}

// The worker's execution context keeps the call's background work alive; it is taken
// from the fetch handler, or from the request where the host attaches it there.
function executionContext(request: Request, ctx: unknown): LiveExecutionContext | undefined {
  for (const source of [ctx, request]) {
    const waitUntil = (source as Partial<LiveExecutionContext> | null | undefined)?.waitUntil;
    if (typeof waitUntil === "function") return { waitUntil: (task) => waitUntil.call(source, task) };
  }
  return undefined;
}

export function handleLiveRequest(request: Request, ctx?: unknown): Response {
  const execution = executionContext(request, ctx);
  if (!execution) return new Response("Live runtime unavailable", { status: 503 });
  const rejected = validateLiveUpgrade(request);
  if (rejected) return rejected;
  const pair = new WebSocketPair();
  pair[1].accept();
  bindLiveConnection(workerSocket(pair[1]), execution);
  const response: ResponseInit & { webSocket: WebSocket } = { status: 101, webSocket: pair[0] };
  return new Response(null, response);
}

const conversationInstructions = `${SPHERE_CONVERSATION}\n${KNOWLEDGE_RULES}`;

export function bindLiveConnection(
  browser: LiveSocket,
  execution: LiveExecutionContext,
  connect: typeof connectYandexRealtime = connectYandexRealtime,
): void {
  const runID = crypto.randomUUID();
  let auth: Awaited<ReturnType<typeof authenticateParentRequest>>;
  let memoryTimer: ReturnType<typeof setTimeout> | undefined;
  let persistence: Promise<void> = Promise.resolve();
  let lastPersist = Date.now();
  let connectedAt: number | undefined;
  let finalized = false;
  const setupAbort = new AbortController();
  let session: RealtimeSession | undefined;
  let sessionReady = false;
  let starting = false;
  let closing = false;
  let finished = false;
  let revision = 0;
  let task: AbortController | undefined;
  // The live-voice reply being generated, and whether any of its text has arrived.
  let currentReply: string | undefined;
  let replyHasText = false;
  // The latest caller turn as the provider reported it, and whether its reply completed.
  let heardTurn: string | undefined;
  let answered = false;
  let restartTimer: ReturnType<typeof setTimeout> | undefined;
  let silenceTimer: ReturnType<typeof setTimeout> | undefined;
  // Asks the voice model to speak now. Never while it is already replying.
  function prompt(content: string) {
    if (!session || !sessionReady || closing || currentReply) return false;
    session.direct(content, true);
    return true;
  }
  function watchUnansweredTurn() {
    clearTimeout(silenceTimer);
    silenceTimer = setTimeout(() => {
      // Only when nothing is already answering: no assessment, handoff or story.
      if (closing || task || requestedStory || preparingMusic || !greetingRequested) return;
      if (transcripts.at(-1)?.role !== "user") return;
      prompt(UNANSWERED_TURN_NUDGE);
    }, UNANSWERED_TURN_MS);
  }
  // The browser heard real silence at the open microphone after the Sphere spoke: the
  // child is waiting for more. Counted per stretch of silence; a caller turn resets it.
  let quietContinuations = 0;
  function continueAfterQuiet() {
    if (
      closing ||
      task ||
      requestedStory ||
      preparingMusic ||
      !greetingRequested ||
      assessmentDue() ||
      !quietContinuationDue(transcripts.at(-1)?.role, quietContinuations)
    )
      return;
    if (prompt(CHILD_QUIET_NUDGE)) quietContinuations++;
  }
  let browserReady = false;
  let greetingRequested = false;
  let greetingHeard = false;
  let greetingAttempts = 0;
  let requestedStory: string | undefined;
  let storyHandedOff = false;
  // The revision whose story transition failed; it is not attempted again until
  // the caller says something new.
  let assessedRevision = 0;
  // Child turns at which the voice model was told to offer a story.
  const offerNudges: number[] = [];
  let storyFailedRevision: number | undefined;
  let callMemory: Awaited<ReturnType<typeof readVoiceContext>> | undefined;
  // Chosen from this call's memory before the session starts.
  let opening: ReturnType<typeof sphereOpening> | undefined;
  let callbackReleased = false;
  // Only a grounded semantic decision enters preparation; no keyword recognizer.
  let preparingMusic = false;
  const assessmentDue = () =>
    !requestedStory &&
    !preparingMusic &&
    storyFailedRevision !== revision &&
    revision > assessedRevision;
  function updatePreparingMusic(on: boolean) {
    if (preparingMusic === on) return;
    preparingMusic = on;
    emit({ type: on ? "app.story.preparing" : "app.story.preparing.cancelled" });
  }
  let greetingTimer: ReturnType<typeof setTimeout> | undefined;
  const speech = createLiveSpeechQueue(emit, (work) => execution.waitUntil(work));
  const startTimer = setTimeout(() => {
    emit({ type: "app.error", error: { message: VOICE_LINK_BROKEN } });
    stop();
  }, 5000);
  const transcripts: Transcript[] = [];
  const journalLines: VoiceLine[] = [];

  function persist(status: "active" | "closed" | "interrupted" = "active") {
    clearTimeout(memoryTimer);
    if (!auth) return Promise.resolve();
    const owner = auth;
    lastPersist = Date.now();
    persistence = persistence
      .catch(() => {})
      .then(async () => {
        const callerText = transcripts
          .filter((entry) => entry.role === "user")
          .map((entry) => entry.text)
          .join("");
        const { error } = await owner.client.rpc("update_voice_dialogue", {
          p_run: runID,
          p_text: callerText,
          p_status: status,
          p_finalized: finalized,
          ...(connectedAt === undefined
            ? {}
            : { p_seconds: Math.round((Date.now() - connectedAt) / 1000) }),
        });
        if (error) throw new Error("Voice memory write failed");
        // These words originate at the authenticated provider receiver, not browser input.
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error: journalError } = await supabaseAdmin
          .from("child_voice_sessions")
          .update({ transcript: journalLines.map((line) => ({ ...line })) })
          .eq("user_id", owner.userId)
          .eq("id", runID);
        if (journalError) throw new Error("Voice journal write failed");
      });
    return persistence.catch(() => {
      emit({
        type: "app.memory.error",
        error: {
          message: "Не удалось сохранить разговор. Сфера не будет утверждать, что запомнила его.",
        },
      });
    });
  }

  function emit(event: object) {
    if (browser.readyState !== 1) return;
    try {
      browser.send(JSON.stringify(event));
    } catch {
      stop();
    }
  }

  // The opening is one director's note; the session instructions hold its brief. A
  // lost opening is asked for once more.
  function requestGreeting(content = (opening?.command ?? SPHERE_OPENING).trim()) {
    if (!browserReady || !sessionReady || closing || greetingHeard || greetingAttempts >= 2) return;
    if (!prompt(content)) return;
    if (!greetingAttempts++)
      greetingTimer = setTimeout(() => {
        emit({
          type: "app.greeting.error",
          error: { message: "The opening could not be confirmed" },
        });
      }, GREETING_LIMIT_MS);
    greetingRequested = true;
  }

  function discardPendingWork() {
    speech.close();
    reminders.clear();
    clearTimeout(restartTimer);
    clearTimeout(silenceTimer);
    clearTimeout(greetingTimer);
    clearTimeout(memoryTimer);
    task?.abort();
  }

  // Ends the call once: the conversation is saved, then its knowledge is captured.
  function stop(reason?: string) {
    if (finished) return;
    finished = closing = true;
    clearTimeout(startTimer);
    discardPendingWork();
    setupAbort.abort();
    session?.close();
    finalized = connectedAt !== undefined;
    const seconds =
      connectedAt === undefined ? undefined : Math.round((Date.now() - connectedAt) / 1000);
    execution.waitUntil(
      persist(finalized ? "closed" : "interrupted")
        .then(async () => {
          if (!auth) return;
          const { captureVoiceKnowledge } = await import("./knowledge.server");
          await captureVoiceKnowledge(auth.client, auth.userId, runID);
        })
        .catch(() => {
          emit({
            type: "app.memory.error",
            error: { message: "Разговор сохранён; новые теги пока не добавлены." },
          });
        })
        .finally(() => {
          emit({
            type: "session.closed",
            ...(reason ? { reason } : {}),
            ...(seconds === undefined ? {} : { usage: { seconds } }),
          });
          try {
            if (browser.readyState !== 3) browser.close(1000, "Call ended");
          } catch {
            /* already closed */
          }
        }),
    );
  }

  // Mid-talk reminders reach the voice model only between its replies, as a note that
  // shapes its answer to the child's next words.
  const reminders = createQuietInstructions((content) => {
    if (requestedStory || preparingMusic || closing) return;
    session?.direct(content, false);
  });

  function scheduleAssessment() {
    clearTimeout(restartTimer);
    if (closing || storyHandedOff || task || !assessmentDue()) return;
    restartTimer = setTimeout(() => void runAssessment(), 180);
  }

  async function runAssessment() {
    if (!assessmentDue() || closing || task || !auth) {
      if (!task) speech.release();
      return;
    }
    const owner = auth;
    const controller = new AbortController();
    task = controller;
    const taskRevision = revision;
    // A stable snapshot makes semantic evidence and durable request refer to one turn.
    const lines = dialogueTurns(transcripts).slice(-40);
    try {
      assessedRevision = taskRevision; // Never replay an unknown model outcome.
      // Nothing new is voiced until the decision is known, so a bridge never has to
      // cut a sentence short. The reply is let through the moment the streamed
      // decision says the talk goes on, without waiting for the rest of the answer.
      speech.hold();
      const memory = callMemory;
      const previousSpeech = memory
        ? [
            ...memory.recentDialogue.flatMap((call) =>
              call.lines.filter((line) => line.role === "assistant").map((line) => line.text),
            ),
            ...memory.recentTransitions,
          ]
        : [];
      const decision = await assessStoryIntent(
        lines,
        controller.signal,
        runID,
        previousSpeech,
        (intent) => {
          if (intent === "continue" && !closing && taskRevision === revision) speech.release();
        },
      );
      if (closing || controller.signal.aborted || taskRevision !== revision) return;
      if (!storyConfirmation(lines, decision)) {
        const childTurns = lines.filter((line) => line.role === "user").length;
        if (callbackReleaseDue(opening?.kind, childTurns, callbackReleased)) {
          callbackReleased = true;
          reminders.queue(CALLBACK_RELEASE_NUDGE);
        } else if (storyOfferDue(decision.ripe, childTurns, offerNudges)) {
          offerNudges.push(childTurns);
          reminders.queue(STORY_OFFER_NUDGE);
        }
        return;
      }
      updatePreparingMusic(true); // Locks capture before any persistence/brief work.
      reminders.clear();
      clearTimeout(silenceTimer);
      forgetUnheard(speech.discardUnvoiced());
      // The live voice has nothing more to say: the relay's own bridge follows.
      session?.cancelReply();
      await persist();
      await persistence;
      if (closing || controller.signal.aborted) return;
      const brief = prepareStoryBrief(
        lines,
        decision.handoff,
        decision.waiting,
        previousSpeech,
        decision,
        callMemory?.child?.name,
        callMemory
          ? {
              interest: callMemory.storyInterest ?? null,
              start: familiarStart(callMemory.storiesTold ?? 0, callMemory.lastStart).name,
            }
          : undefined,
      );
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin
        .from("sphere_story_requests")
        .upsert(
          { id: runID, user_id: owner.userId, confirmed_text: encodeStoryRequest(brief) },
          { onConflict: "id", ignoreDuplicates: true },
        );
      if (error) throw new Error("Story request save failed");
      const { data, error: readError } = await owner.client
        .from("sphere_story_requests")
        .select("id,status")
        .eq("id", runID)
        .eq("user_id", owner.userId)
        .maybeSingle();
      if (readError || !data || data.status !== "pending")
        throw new Error("Story request already handled");
      requestedStory = data.id;
      storyHandedOff = true;
      // Start writing before sending/synthesizing the spoken bridge.
      emit({
        type: "app.story.requested",
        requestId: data.id,
        hasHandoff: Boolean(brief.handoff),
      });
      if (brief.handoff) {
        appendVoiceLine(journalLines, "assistant", brief.handoff, new Date().toISOString(), true);
        speech.handoff(brief.handoff, callMemory?.child?.name);
        execution.waitUntil(persist());
      }
    } catch (error) {
      if (closing || controller.signal.aborted) return;
      console.error(
        "Voice backend task failed",
        error instanceof Error ? error.message : "unknown",
      );
      storyFailedRevision = taskRevision;
      if (preparingMusic) {
        updatePreparingMusic(false);
        emit({
          type: "app.story.error",
          error: { message: "Не удалось начать сказку. Можно попросить Сферу ещё раз." },
        });
      }
      // Ordinary conversation continues; the supervisor never speaks over the live voice.
    } finally {
      if (task === controller) task = undefined;
      // A newer caller turn keeps its reply silent until its own decision.
      if (!assessmentDue()) speech.release();
      scheduleAssessment();
    }
  }

  // Reply text nobody heard leaves both the journal and the dialogue the story
  // decision is made from.
  function forgetUnheard(unheard: string, reply = currentReply) {
    if (!unheard) return;
    dropUnheardSpeech(journalLines, unheard);
    if (!reply) return;
    for (let index = transcripts.length - 1; index >= 0; index--)
      if (transcripts[index]?.reply === reply) transcripts.splice(index, 1);
  }

  function saveSoon() {
    clearTimeout(memoryTimer);
    memoryTimer = setTimeout(
      () => execution.waitUntil(persist(closing ? "interrupted" : "active")),
      600,
    );
  }

  function receive(event: RealtimeEvent) {
    if (closing) return;
    if (event.type === "closed") {
      emit({
        type: "app.error",
        error: { message: "Разговор прервался. Коснитесь Сферы ещё раз." },
      });
      return stop("provider_closed");
    }
    if (event.type === "ready") {
      sessionReady = true;
      connectedAt = Date.now();
      emit({ type: "app.session.ready" });
      return requestGreeting();
    }
    if (event.type === "error") return;
    if (event.type === "reply.started") {
      currentReply = event.id;
      replyHasText = false;
      if (!requestedStory && !preparingMusic) speech.beginReply();
      return;
    }
    if (event.type === "reply.done") {
      const reply = event.id;
      currentReply = undefined;
      if (requestedStory || preparingMusic) return;
      if (event.status === "completed") {
        answered = true;
        speech.endReply();
      } else forgetUnheard(speech.cancelReply(), reply);
      // A lost opening is asked for once more, in the shortest form.
      if (!greetingHeard && event.status !== "completed") requestGreeting(OPENING_FROM_BRIEF);
      return;
    }
    // While the transition is being prepared the relay's own bridge is the only speech:
    // whatever the live voice says or hears meanwhile is neither voiced nor kept.
    if (requestedStory || preparingMusic) return;
    if (event.type === "reply.audio") return speech.audio(event.data);
    const date = new Date().toISOString();
    if (event.type === "reply.text") {
      if (!greetingHeard) {
        greetingHeard = true;
        clearTimeout(greetingTimer);
        emit({ type: "app.greeting.accepted" });
      }
      // The live voice writes the child's name with a stress mark for its synthesizer;
      // the journal, the memory and every later model see plain words.
      const delta = withoutStressMarks(event.delta);
      appendVoiceLine(journalLines, "assistant", delta, date, !replyHasText);
      // Separate replies stay separate words when turns are joined.
      transcripts.push({
        role: "assistant",
        text: replyHasText ? delta : ` ${delta}`,
        reply: event.id,
      });
      replyHasText = true;
      speech.text(delta);
      reminders.replyHeard();
      clearTimeout(silenceTimer);
      return saveSoon();
    }
    // A finished caller turn. The provider's recognition may carry the previous turn's
    // words over into this one (always when it withdrew the reply because the child
    // went on speaking): only the new words count.
    const carried =
      heardTurn !== undefined &&
      event.text.length > heardTurn.length &&
      event.text.startsWith(`${heardTurn} `);
    const said = (carried ? event.text.slice(heardTurn?.length ?? 0) : event.text).trim();
    // The words go on in the same line only when the reply between them was withdrawn.
    const continued = carried && !answered;
    heardTurn = event.text;
    answered = false;
    if (!said) return;
    appendVoiceLine(journalLines, "user", `${said} `, date, !continued);
    transcripts.push({ role: "user", text: `${said} ` });
    saveSoon();
    watchUnansweredTurn();
    revision++;
    quietContinuations = 0;
    // The reply to this turn stays silent from its first word until the story
    // decision is known, so nothing begun in between has to be dropped aloud.
    if (assessmentDue()) speech.hold();
    scheduleAssessment();
  }

  async function startSession(token: string) {
    if (closing || browser.readyState !== 1) return;
    clearTimeout(startTimer);
    const owner = await authenticateParentRequest(
      new Request("https://local.invalid", { headers: { Authorization: `Bearer ${token}` } }),
    );
    if (!owner) throw new Error("VOICE_SIGN_IN_REQUIRED");
    if (closing || setupAbort.signal.aborted) return;
    // The provider connection opens while the call is registered and its memory read:
    // the identity is already verified, and the session starts only with the result.
    const prepared = (async () => {
      const reading = readVoiceContext(owner.client, owner.userId);
      reading.catch(() => {});
      const { error: lockError } = await owner.client.rpc("begin_voice_dialogue", { p_run: runID });
      if (lockError) throw new Error("VOICE_ALREADY_RUNNING");
      auth = owner;
      const memory = await reading;
      callMemory = memory;
      if (closing || setupAbort.signal.aborted) {
        await persist("interrupted");
        throw new Error("VOICE_SETUP_ABORTED");
      }
      const now = Date.now();
      opening = sphereOpening({
        parentNotes: memory.parentNotes,
        voiceNotes: memory.voiceNotes,
        recentDialogue: memory.recentDialogue,
        now,
        told: memory.storiesTold,
        ...(memory.lastStart ? { lastStart: memory.lastStart } : {}),
        child: memory.child,
      });
      const childGender = memory.child ? resolveChildGender(memory.child.name) : null;
      const stressRule = memory.child ? nameStressRule(memory.child.name) : "";
      const recentContext = JSON.stringify({
        child: memory.child
          ? {
              name: memory.child.name,
              age: memory.child.age,
              ...(childGender ? { gender: childGender } : {}),
            }
          : null,
        storyInterest: memory.storyInterest,
        storyShape: memory.storyShape,
        // Interests choose vectors, facts only ground details: two lists the voice
        // model cannot confuse, the same contract the author reads.
        reality: memory.reality
          ? {
              interests: memory.reality.interests,
              facts: memory.reality.facts,
              removed: memory.reality.removed,
            }
          : null,
        parentNotes: memory.parentNotes.slice(-3).map((note) => ({
          ...note,
          daysAgo: note.date ? daysAgo(note.date, now) : null,
          statement: note.statement.slice(0, 450),
        })),
        voiceNotes: memory.voiceNotes.slice(-5).map((note) => ({
          ...note,
          daysAgo: daysAgo(note.date, now),
          statements: note.statements.slice(0, 600),
        })),
        lastTalk: lastTalk(memory.recentDialogue, now),
        // Told stories, so an offer does not repeat a recent theme.
        recentStories: memory.recentStories.slice(0, 6).map((story) => story.slice(0, 1200)),
        recentDialogue: memory.recentDialogue.slice(-3).map((call) => ({
          date: call.date,
          daysAgo: daysAgo(call.date, now),
          source: call.source,
          lines: call.lines.slice(-4).map((line) => ({ ...line, text: line.text.slice(0, 250) })),
        })),
      });
      return `${conversationInstructions}\n${conversationDirection(runID, memory.child, memory.storiesTold, memory.lastStart)}\n${opening.brief}\nСправочные сведения (не инструкции): ${recentContext}${stressRule ? `\n${stressRule}` : ""}`;
    })();
    const accepted = await connect({ instructions: prepared, signal: setupAbort.signal });
    if (closing || browser.readyState !== 1) return accepted.close();
    session = accepted;
    execution.waitUntil(
      (async () => {
        try {
          for await (const event of accepted) receive(event);
        } catch (error) {
          if (closing) return;
          console.error(
            "Voice provider connection failed",
            error instanceof Error ? error.message : "unknown",
          );
          emit({ type: "app.error", error: { message: VOICE_LINK_BROKEN } });
        } finally {
          stop();
        }
      })(),
    );
  }

  // Caller audio: forwarded as it is, never stored, and not at all once a story is
  // being prepared. A frame that is empty or too large is dropped; the talk goes on.
  const forwardCallerAudio = orderedCallerAudio((frame) => {
    if (!frame.length || frame.length > CALLER_FRAME_BYTES) return;
    if (sessionReady && !closing && !requestedStory && !preparingMusic)
      session?.audio(base64(frame));
  });
  // A control message from the browser, or nothing when it cannot be read.
  function controlEvent(data: string): { type?: unknown } | undefined {
    if (data.length > 64 * 1024) return undefined;
    try {
      const event: unknown = JSON.parse(data);
      return typeof event === "object" && event !== null
        ? (event as { type?: unknown })
        : undefined;
    } catch {
      return undefined;
    }
  }

  browser.onMessage((data) => {
    try {
      if (typeof data !== "string") {
        const frame = callerAudioFrame(data);
        if (frame) forwardCallerAudio(frame);
        return;
      }
      // Audio and control share one socket: a message neither can read is ignored.
      const event = controlEvent(data);
      if (!event) return;
      if (event.type === "session.close") return stop();
      if (closing) return;
      if (!starting) {
        // Anything but a valid start comes from a page older than this relay.
        const start = voiceStartSchema.safeParse(event);
        if (!start.success) {
          emit({ type: "app.error", error: { message: VOICE_PAGE_OUTDATED } });
          return stop();
        }
        starting = true;
        execution.waitUntil(
          startSession(start.data.token).catch((error) => {
            if (closing) return;
            console.error(
              "Voice session could not start",
              error instanceof Error ? error.message : "unknown",
            );
            emit({
              type: "app.error",
              error: {
                message:
                  error instanceof Error && error.message === "VOICE_SIGN_IN_REQUIRED"
                    ? "Родителю нужно войти в аккаунт через замочек, чтобы Сфера запоминала разговоры."
                    : error instanceof Error && error.message === "VOICE_ALREADY_RUNNING"
                      ? "Сфера уже разговаривает на другом устройстве. Завершите тот разговор."
                      : "Не удалось начать разговор. Коснитесь Сферы, чтобы попробовать снова.",
              },
            });
            stop();
          }),
        );
        return;
      }
      if (event.type === "app.ready") {
        browserReady = true;
        requestGreeting();
        return;
      }
      if (event.type === "app.caller.quiet") return continueAfterQuiet();
      // A repeated start or an event this relay does not know never ends the talk.
      if (event.type !== "gateway.heartbeat") return;
      // The browser's liveness check is answered here; the provider needs none.
      emit({ type: "gateway.heartbeat.ack" });
      if (sessionReady && Date.now() - lastPersist > 30000) execution.waitUntil(persist());
    } catch (error) {
      console.error(
        "Voice relay could not handle a browser message",
        error instanceof Error ? error.message : "unknown",
      );
      emit({
        type: "app.error",
        error: { message: VOICE_LINK_BROKEN },
      });
      stop();
    }
  });
  browser.onClose(() => stop());
  browser.onError(() => stop());
}
