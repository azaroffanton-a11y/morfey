import { createQuietInstructions } from "./quiet-instructions";
import { authenticateParentRequest } from "./parent-chat.server";
import { eveningLog, shortId } from "./evening-log.server";
import {
  readInterruptedTalk,
  readVoiceContext,
  voiceSessionBrief,
  type InterruptedTalk,
} from "./child-voice.server";
import { voiceStartSchema } from "./child-voice";
import { dialogueTurns, storyConfirmation } from "./sphere-story";
import { appendVoiceLine, dropUnheardSpeech, type VoiceLine } from "./journal";
import {
  SPHERE_OPENING,
  OPENING_FROM_BRIEF,
  type SphereOpening,
  UNANSWERED_TURN_MS,
  UNANSWERED_TURN_NUDGE,
  quietNudge,
  quietContinuationDue,
  INVITE_STEP_NOTE,
  storyOfferDue,
} from "./child-conversation";
import { assessStoryIntent, intentEvening } from "./story-intent.server";
import { encodeStoryRequest, prepareStoryBrief } from "./story-brief";
import { createLiveSpeechQueue } from "./live-speech.server";
import { withoutStressMarks } from "./child-phonetics";
import { withoutEmoji } from "./plain-text";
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
export const VOICE_PAGE_OUTDATED = "Морфей обновился. Обновите страницу и коснитесь Морфея снова.";
export const VOICE_LINK_BROKEN = "Связь с Морфеем сбилась. Коснитесь Морфея ещё раз.";
// One frame of caller audio from the browser: 16-bit mono PCM, well under a second.
export const CALLER_FRAME_BYTES = 64 * 1024;
// How long the opening may stay silent before the browser is told it was lost.
export const GREETING_LIMIT_MS = 10_000;
// A browser that sends nothing for this long is gone (its link dropped without a close):
// the talk is saved as interrupted so it can be continued.
export const BROWSER_SILENCE_MS = 12_000;
// The call being continued may still be closing; its place is asked for a few times.
export const CALL_SLOT_ATTEMPTS = 8;
export const CALL_SLOT_WAIT_MS = 2_000;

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
  // Journal timings of this call: its steps, and how long each caller turn waited for
  // the first sound of an answer.
  const call = (phase: string, since: number, more: Record<string, string | number> = {}) =>
    eveningLog("call", { run: shortId(runID), phase, ms: Date.now() - since, ...more });
  let startedAt: number | undefined;
  let turnAt: number | undefined;
  let finalized = false;
  // The caller asked to end the talk. Any other ending is an interruption, and the next
  // call within the resume window continues the talk.
  let ended = false;
  // The interrupted talk this call continues, in front of its own lines.
  let earlier: InterruptedTalk["lines"] = [];
  let lastBeat = Date.now();
  let watchdog: ReturnType<typeof setInterval> | undefined;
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
    if (prompt(quietNudge(quietContinuations))) quietContinuations++;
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
  let opening: SphereOpening | undefined;
  // Child turn counts whose following step was already named to the voice model.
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
          // The provider's own turns, saved in the same owner-derived write as the caller's words.
          p_transcript: journalLines.map((line) => ({ ...line })),
          // The interest this talk opened with, so the next evening turns to another.
          ...(callMemory?.storyInterest
            ? { p_opening_interest: callMemory.storyInterest.slice(0, 300) }
            : {}),
        });
        if (error) throw new Error("Voice memory write failed");
      });
    return persistence.catch(() => {
      emit({
        type: "app.memory.error",
        error: {
          message: "Не удалось сохранить разговор. Морфей не будет утверждать, что запомнил его.",
        },
      });
    });
  }

  function emit(event: object) {
    const type = (event as { type?: unknown }).type;
    if (turnAt !== undefined && (type === "app.speech.audio" || type === "app.story.requested")) {
      call(type === "app.speech.audio" ? "answer_heard" : "tale_requested", turnAt);
      turnAt = undefined;
    }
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
    clearInterval(watchdog);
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
    // Billing evidence: the Realtime voice is charged for the whole connected time.
    if (seconds !== undefined) console.info("Voice usage", JSON.stringify({ purpose: "realtime", seconds }));
    eveningLog("call_end", {
      run: shortId(runID),
      reason: reason ?? (ended ? "caller" : requestedStory ? "tale" : "closed"),
      seconds,
    });
    execution.waitUntil(
      persist(finalized && (ended || requestedStory) ? "closed" : "interrupted")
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
    const lines = dialogueTurns([...earlier, ...transcripts]).slice(-40);
    try {
      assessedRevision = taskRevision; // Never replay an unknown model outcome.
      // Nothing new is voiced until the decision is known, so a bridge never has to
      // cut a sentence short. The reply is let through the moment the streamed
      // decision says the talk goes on, without waiting for the rest of the answer.
      speech.hold();
      const decision = await assessStoryIntent(
        lines,
        controller.signal,
        runID,
        (intent) => {
          if (intent === "continue" && !closing && taskRevision === revision) speech.release();
        },
        intentEvening(callMemory),
      );
      if (closing || controller.signal.aborted || taskRevision !== revision) return;
      if (!storyConfirmation(lines, decision)) {
        const childTurns = lines.filter((line) => line.role === "user").length;
        if (storyOfferDue(decision.ripe, childTurns, offerNudges)) {
          offerNudges.push(childTurns);
          reminders.queue(INVITE_STEP_NOTE);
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
        [],
        decision,
        callMemory?.child?.name,
        callMemory
          ? { interest: callMemory.storyInterest ?? null }
          : undefined,
      );
      // One durable request per call, owned by the account the database derives itself.
      const { data: requestStatus, error } = await owner.client.rpc("request_sphere_story", {
        p_run: runID,
        p_confirmed_text: encodeStoryRequest(brief),
      });
      if (error) throw new Error("Story request save failed");
      if (requestStatus !== "pending") throw new Error("Story request already handled");
      requestedStory = runID;
      storyHandedOff = true;
      // Start writing before sending/synthesizing the spoken bridge.
      emit({
        type: "app.story.requested",
        requestId: runID,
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
          error: { message: "Не удалось начать сказку. Можно попросить Морфея ещё раз." },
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
        error: { message: "Разговор прервался. Коснитесь Морфея ещё раз." },
      });
      return stop("provider_closed");
    }
    if (event.type === "ready") {
      sessionReady = true;
      connectedAt = Date.now();
      if (startedAt !== undefined) call("voice_ready", startedAt);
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
      if (!greetingHeard && event.status !== "completed")
        requestGreeting(earlier.length ? opening?.command : OPENING_FROM_BRIEF);
      return;
    }
    // While the transition is being prepared the relay's own bridge is the only speech:
    // whatever the live voice says or hears meanwhile is neither voiced nor kept.
    if (requestedStory || preparingMusic) return;
    if (event.type === "reply.audio") return speech.audio(event.data);
    const date = new Date().toISOString();
    if (event.type === "reply.text") {
      // Keep spaces in deltas, but an emoji-only fragment is not spoken text.
      const delta = withoutEmoji(withoutStressMarks(event.delta));
      if (!delta) return;
      if (!greetingHeard) {
        greetingHeard = true;
        if (connectedAt !== undefined) call("greeting", connectedAt);
        clearTimeout(greetingTimer);
        emit({ type: "app.greeting.accepted" });
      }
      // The live voice writes the child's name with a stress mark for its synthesizer;
      // the journal, the memory and every later model see plain words.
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
    turnAt = Date.now();
    revision++;
    quietContinuations = 0;
    // The reply to this turn stays silent from its first word until the story
    // decision is known, so nothing begun in between has to be dropped aloud.
    if (assessmentDue()) speech.hold();
    scheduleAssessment();
  }

  async function startSession(token: string, timeZone?: string) {
    if (closing || browser.readyState !== 1) return;
    clearTimeout(startTimer);
    const began = (startedAt = Date.now());
    const owner = await authenticateParentRequest(
      new Request("https://local.invalid", { headers: { Authorization: `Bearer ${token}` } }),
    );
    call("identity", began, { outcome: owner ? "ok" : "refused" });
    if (!owner) throw new Error("VOICE_SIGN_IN_REQUIRED");
    if (closing || setupAbort.signal.aborted) return;
    // The provider connection opens while the call is registered and its memory read:
    // the identity is already verified, and the session starts only with the result.
    const prepared = (async () => {
      const reading = readVoiceContext(owner.client, owner.userId);
      reading.catch(() => {});
      for (let attempt = 1; ; attempt++) {
        const { error } = await owner.client.rpc("begin_voice_dialogue", { p_run: runID });
        if (!error) break;
        if (attempt >= CALL_SLOT_ATTEMPTS || closing || setupAbort.signal.aborted)
          throw new Error("VOICE_ALREADY_RUNNING");
        await new Promise((resolve) => setTimeout(resolve, CALL_SLOT_WAIT_MS));
      }
      call("registered", began);
      auth = owner;
      // Continuing is optional: a failed read starts an ordinary talk.
      const resumed = await readInterruptedTalk(owner.client, owner.userId, runID).catch(
        () => null,
      );
      const memory = resumed?.interest
        ? { ...(await reading), storyInterest: resumed.interest }
        : await reading;
      callMemory = memory;
      call("memory_read", began);
      earlier = (resumed?.lines ?? []).map((line) => ({ ...line, text: `${line.text.trim()} ` }));
      if (closing || setupAbort.signal.aborted) {
        await persist("interrupted");
        throw new Error("VOICE_SETUP_ABORTED");
      }
      const brief = voiceSessionBrief(memory, runID, Date.now(), timeZone, resumed);
      opening = brief.opening;
      return brief.instructions;
    })();
    const accepted = await connect({ instructions: prepared, signal: setupAbort.signal });
    call("voice_connected", began);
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
    lastBeat = Date.now();
    try {
      if (typeof data !== "string") {
        const frame = callerAudioFrame(data);
        if (frame) forwardCallerAudio(frame);
        return;
      }
      // Audio and control share one socket: a message neither can read is ignored.
      const event = controlEvent(data);
      if (!event) return;
      if (event.type === "session.close") {
        ended = true;
        return stop();
      }
      if (event.type === "session.pause") return stop("paused");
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
          startSession(start.data.token, start.data.timeZone).catch((error) => {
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
                    ? "Родителю нужно войти в аккаунт через замочек, чтобы Морфей запоминал разговоры."
                    : error instanceof Error && error.message === "VOICE_ALREADY_RUNNING"
                      ? "Морфей уже разговаривает на другом устройстве. Завершите тот разговор."
                      : "Не удалось начать разговор. Коснитесь Морфея, чтобы попробовать снова.",
              },
            });
            stop();
          }),
        );
        return;
      }
      if (event.type === "app.ready") {
        browserReady = true;
        watchdog ??= setInterval(() => {
          if (Date.now() - lastBeat > BROWSER_SILENCE_MS) stop("browser_silent");
        }, 2_000);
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
