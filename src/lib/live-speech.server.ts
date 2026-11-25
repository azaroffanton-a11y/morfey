import { speechBase64, synthesizeSphereSpeech } from "./yandex-speech.server";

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
  let chain = Promise.resolve();
  let abort = new AbortController();
  let closed = false;
  function enqueue(text: string, handoff = false) {
    if (closed || !text.trim()) return;
    const version = revision;
    const signal = abort.signal;
    const id = ++sequence;
    emit({ type: "app.speech.pending", revision: version, sequence: id, handoff });
    chain = chain.then(async () => {
      if (closed || version !== revision) return;
      try {
        const audio = await synthesizeSphereSpeech(text, { signal });
        const data = await speechBase64(audio);
        if (closed || version !== revision) return;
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
      } catch (error) {
        if (closed || version !== revision) return;
        emit({
          type: "app.error",
          error: { message: error instanceof Error ? error.message : "Голос Яндекса недоступен." },
        });
      }
    });
    waitUntil(chain);
  }
  function flush() {
    clearTimeout(timer);
    const text = pending;
    pending = "";
    enqueue(text);
  }
  function append(delta: string) {
    if (closed) return;
    pending += delta;
    let match = /[.!?…][»”"]?(?:\s|$)/u.exec(pending);
    while (match) {
      const end = match.index + match[0].length;
      enqueue(pending.slice(0, end));
      pending = pending.slice(end);
      match = /[.!?…][»”"]?(?:\s|$)/u.exec(pending);
    }
    clearTimeout(timer);
    if (pending.trim()) timer = setTimeout(flush, 650);
  }
  function interrupt() {
    clearTimeout(timer);
    pending = "";
    revision++;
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
    enqueue(text, true);
  }
  return { append, interrupt, close, handoff };
}
