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
    resolve: (data: string | null) => void;
  }[] = [];
  let abort = new AbortController();
  let closed = false;
  let spoken = false;
  function pump() {
    while (!closed && active < 2 && jobs.length) {
      const job = jobs.shift();
      if (!job) return;
      if (job.version !== revision) {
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
          if (!closed && job.version === revision) {
            // Do not keep spending on a reply whose first audio is unavailable.
            // Abort queued work; an unknown paid result is never replayed.
            interrupt();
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
    text = cleanSpeechHesitations(text);
    if (closed || !text.trim()) return;
    const version = revision;
    const signal = abort.signal;
    const id = ++sequence;
    spoken = true;
    emit({
      type: "app.speech.pending",
      revision: version,
      sequence: id,
      handoff,
      handover: handoff || handsOver(text, tail),
    });
    const audio = new Promise<string | null>((resolve) => {
      jobs.push({ text, handoff, version, id, signal, resolve });
    });
    delivery = delivery.then(async () => {
      if (closed || version !== revision) return;
      const data = await audio;
      if (!data || closed || version !== revision) return;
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
  function interrupt() {
    clearTimeout(timer);
    pending = "";
    spoken = false;
    revision++;
    jobs.splice(0).forEach((job) => job.resolve(null));
    delivery = Promise.resolve();
    abort.abort();
    abort = new AbortController();
    emit({ type: "app.speech.interrupted", revision });
  }
  function close() {
    interrupt();
    closed = true;
  }
  function handoff(text: string) {
    interrupt();
    if (!cleanSpeechHesitations(text)) {
      emit({ type: "app.speech.handoff.skipped" });
      return;
    }
    enqueue(text, true);
  }
  return { append, interrupt, close, handoff };
}
