import { speechBase64, synthesizeSphereSpeech } from "./yandex-speech.server";
import { cleanSpeechHesitations } from "./speech-cleanup";

export const SPEECH_COALESCE_MS = 380;
// A short opening statement is held briefly so it is spoken together with the
// thought that follows it, not as a lone phrase followed by silence.
export const SPEECH_OPENER_HOLD_MS = 700;
export const SPEECH_OPENER_CHARS = 40;

// A reply hands the word over only when its spoken part ends with a question
// and no unfinished text is still waiting behind it.
export function handsOver(spoken: string, tail = "") {
  return !tail.trim() && /\?[»”"']?\s*$/u.test(spoken);
}

// Only the authenticated relay feeds this queue with provider-owned assistant text.
// Sentence boundaries are text batching, never evidence that a voice turn ended.
export function createLiveSpeechQueue(
  emit: (event: object) => void,
  waitUntil: (work: Promise<unknown>) => void,
) {
  let revision = 0;
  let sequence = 0;
  let pending = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  let delivery = Promise.resolve();
  let active = 0;
  const jobs: {
    text: string;
    handoff: boolean;
    version: number;
    id: number;
    signal: AbortSignal;
    dropped: boolean;
    resolve: (data: string | null) => void;
  }[] = [];
  // While the relay decides whether the caller asked for a story, new reply pieces are
  // synthesized silently: neither announced nor delivered until the decision settles.
  let gate: Promise<void> = Promise.resolve();
  let openGate: (() => void) | undefined;
  const held: { job: (typeof jobs)[number]; announce: () => void; raw: string }[] = [];
  let abort = new AbortController();
  let closed = false;
  let spoken = false;
  function pump() {
    while (!closed && active < 2 && jobs.length) {
      const job = jobs.shift();
      if (!job) return;
      if (job.version !== revision || job.dropped) {
        job.resolve(null);
        continue;
      }
      active++;
      const work = (async () => {
        try {
          const audio = await synthesizeSphereSpeech(job.text, {
            signal: job.signal,
            narration: job.handoff,
          });
          job.resolve(await speechBase64(audio));
        } catch (error) {
          job.resolve(null);
          if (!closed && job.version === revision && !job.dropped) {
            // Do not keep spending on a reply whose first audio is unavailable.
            // Abort queued work; an unknown paid result is never replayed.
            interrupt();
            if (job.handoff) emit({ type: "app.speech.handoff.skipped" });
            emit({
              type: "app.error",
              error: {
                message: error instanceof Error ? error.message : "Голос Яндекса недоступен.",
              },
            });
          }
        } finally {
          active--;
          pump();
        }
      })();
      waitUntil(work);
    }
  }
  function enqueue(text: string, handoff = false, tail = "") {
    const raw = text;
    text = cleanSpeechHesitations(text);
    if (closed || !text.trim()) return;
    const version = revision;
    const signal = abort.signal;
    const id = ++sequence;
    spoken = true;
    const announce = () =>
      emit({
        type: "app.speech.pending",
        revision: version,
        sequence: id,
        handoff,
        handover: handoff || handsOver(text, tail),
      });
    const job = {
      text,
      handoff,
      version,
      id,
      signal,
      dropped: false,
      resolve: (_: string | null) => {},
    };
    const audio = new Promise<string | null>((resolve) => {
      job.resolve = resolve;
      jobs.push(job);
    });
    const decided = gate;
    if (openGate) held.push({ job, announce, raw });
    else announce();
    delivery = delivery.then(async () => {
      await decided;
      if (closed || version !== revision || job.dropped) return;
      const data = await audio;
      if (!data || closed || version !== revision || job.dropped) return;
      // Small wire frames avoid control-socket backpressure for longer replies.
      for (let offset = 0; offset < data.length; offset += 32000) {
        emit({
          type: "app.speech.chunk",
          revision: version,
          sequence: id,
          data: data.slice(offset, offset + 32000),
          final: offset + 32000 >= data.length,
          handoff,
        });
      }
    });
    waitUntil(delivery);
    pump();
  }
  // A quiet network is NOT the end of a thought. Retain unfinished tails,
  // decimals, abbreviations and ellipses until real closing punctuation arrives.
  function closedEnds() {
    const ends: number[] = [];
    for (const match of pending.matchAll(/[.!?]+[»”"']?(?=\s|$)/gu)) {
      const stop = match.index + match[0].length;
      if (
        match[0].startsWith(".") &&
        (match[0].startsWith("..") ||
          /(?:^|\s)(?:[А-ЯЁ]|т|д|г|ул|им|стр|рис|др)\.$/u.test(pending.slice(0, stop)))
      )
        continue;
      ends.push(stop);
    }
    return ends;
  }
  const closedEnd = () => closedEnds().at(-1) ?? 0;
  // The first full sentence of a reply is spoken as soon as the next one has begun,
  // instead of waiting for the whole reply: the rest is synthesized while it plays.
  function speakFirstSentence() {
    if (spoken) return;
    const end = closedEnds().find(
      (stop) =>
        pending.slice(0, stop).trim().length >= SPEECH_OPENER_CHARS &&
        /\S/u.test(pending.slice(stop)),
    );
    if (!end) return;
    const text = pending.slice(0, end);
    pending = pending.slice(end);
    enqueue(text, false, pending);
  }
  function flush() {
    clearTimeout(timer);
    const end = closedEnd();
    if (!end) return;
    const text = pending.slice(0, end);
    pending = pending.slice(end);
    enqueue(text, false, pending);
  }
  function append(delta: string) {
    if (closed) return;
    pending += delta;
    clearTimeout(timer);
    speakFirstSentence();
    const end = closedEnd();
    if (!end) return;
    // Coalescing window only; it never forces incomplete text to speech. Wide enough
    // that one reply is usually one synthesis with its own intonation and pauses.
    const text = pending.slice(0, end);
    // A closing question hands the word over: nothing more is coming, so it is spoken
    // at once. A lone short question still waits, in case the thought continues.
    if (
      handsOver(text, pending.slice(end)) &&
      (spoken || text.trim().length >= SPEECH_OPENER_CHARS)
    )
      return flush();
    const opener = !spoken && !text.includes("?") && text.trim().length < SPEECH_OPENER_CHARS;
    timer = setTimeout(() => flush(), opener ? SPEECH_OPENER_HOLD_MS : SPEECH_COALESCE_MS);
  }
  function hold() {
    if (openGate) return;
    gate = new Promise((resolve) => {
      openGate = resolve;
    });
  }
  function release() {
    held.splice(0).forEach(({ announce }) => announce());
    openGate?.();
    openGate = undefined;
  }
  // Speech that has been announced always plays to its end. Only text the child has
  // not heard yet is dropped: the unfinished tail and silently held pieces. Returns
  // the dropped provider text, so the transcript can keep only what was heard.
  function discardUnvoiced() {
    clearTimeout(timer);
    let unheard = "";
    held.splice(0).forEach(({ job, raw }) => {
      job.dropped = true;
      unheard += raw;
    });
    unheard += pending;
    pending = "";
    spoken = false;
    release();
    return unheard;
  }
  // Teardown and synthesis failure only; a caller turn or a story never cuts speech.
  function interrupt() {
    clearTimeout(timer);
    pending = "";
    spoken = false;
    revision++;
    held.length = 0;
    release();
    const lostHandoff = jobs.splice(0).filter((job) => (job.resolve(null), job.handoff)).length;
    if (lostHandoff && !closed) emit({ type: "app.speech.handoff.skipped" });
    delivery = Promise.resolve();
    abort.abort();
    abort = new AbortController();
    emit({ type: "app.speech.interrupted", revision });
  }
  function close() {
    closed = true;
    interrupt();
  }
  // The bridge is queued behind what is already sounding, never over it.
  function handoff(text: string) {
    discardUnvoiced();
    if (!cleanSpeechHesitations(text)) {
      emit({ type: "app.speech.handoff.skipped" });
      return;
    }
    enqueue(text, true);
  }
  return { append, interrupt, close, handoff, hold, release, discardUnvoiced };
}
