import { speechBase64, synthesizeSphereSpeech } from "./yandex-speech.server";

// A reply hands the word over only when its spoken part ends with a question
// and no unfinished text is still waiting behind it.
export function handsOver(spoken: string, tail = "") {
  return !tail.trim() && /\?[»”"']?\s*$/u.test(spoken);
}

// Base64 pieces sent to the browser; a multiple of four characters and of whole samples.
const WIRE_FRAME = 32_000;

// What the Sphere says aloud in a call. Dialogue replies arrive from the live voice as
// ready audio and are passed on; the story bridge is synthesized here with the narration
// profile. Only the authenticated relay feeds this queue.
export function createLiveSpeechQueue(
  emit: (event: object) => void,
  waitUntil: (work: Promise<unknown>) => void,
) {
  let revision = 0;
  let sequence = 0;
  let closed = false;
  let abort = new AbortController();
  // While the relay decides whether the caller asked for a story, a new reply is kept
  // back whole: neither announced nor delivered until the decision settles.
  let holding = false;
  let reply:
    | {
        id: number;
        held: boolean;
        announced: boolean;
        text: string;
        audio: string[];
        ended: boolean;
      }
    | undefined;
  function announce(current: NonNullable<typeof reply>) {
    if (current.announced) return;
    current.announced = true;
    // Until its end is known a reply has not handed the word over.
    emit({
      type: "app.speech.pending",
      revision,
      sequence: current.id,
      handoff: false,
      handover: false,
    });
  }
  function deliver(current: NonNullable<typeof reply>, data: string) {
    announce(current);
    for (let offset = 0; offset < data.length; offset += WIRE_FRAME)
      emit({
        type: "app.speech.audio",
        revision,
        sequence: current.id,
        data: data.slice(offset, offset + WIRE_FRAME),
        // The browser joins the frames of one provider piece back together.
        final: offset + WIRE_FRAME >= data.length,
      });
  }
  function finish(current: NonNullable<typeof reply>) {
    if (current.announced)
      emit({
        type: "app.speech.end",
        revision,
        sequence: current.id,
        handover: handsOver(current.text),
      });
    if (reply === current) reply = undefined;
  }
  // The live voice began a reply. One that was announced and left open is closed first.
  function beginReply() {
    if (closed) return;
    if (reply?.announced) finish(reply);
    reply = { id: ++sequence, held: holding, announced: false, text: "", audio: [], ended: false };
  }
  function text(delta: string) {
    if (reply) reply.text += delta;
  }
  function audio(data: string) {
    if (closed || !reply || !data) return;
    if (reply.held) reply.audio.push(data);
    else deliver(reply, data);
  }
  function endReply() {
    if (!reply) return;
    reply.ended = true;
    if (!reply.held) finish(reply);
  }
  function hold() {
    holding = true;
  }
  function release() {
    holding = false;
    const current = reply;
    if (!current?.held) return;
    current.held = false;
    current.audio.splice(0).forEach((data) => deliver(current, data));
    if (current.ended) finish(current);
  }
  // Speech that has been announced always plays to its end. Only a reply the child has
  // not heard a word of is dropped. Returns its text, so the transcript can keep only
  // what was heard; the rest of that reply's audio is ignored until the next one begins.
  function discardUnvoiced() {
    holding = false;
    const current = reply;
    if (!current || current.announced) return "";
    reply = undefined;
    return current.text;
  }
  // The live voice withdrew or failed a reply: an unheard one disappears, a sounding
  // one is closed where it stands.
  function cancelReply() {
    const current = reply;
    if (!current) return "";
    if (!current.announced) {
      reply = undefined;
      return current.text;
    }
    current.ended = true;
    current.held = false;
    finish(current);
    return "";
  }
  // Teardown and synthesis failure only; a caller turn or a story never cuts speech.
  function interrupt() {
    revision++;
    reply = undefined;
    holding = false;
    abort.abort();
    abort = new AbortController();
    emit({ type: "app.speech.interrupted", revision });
  }
  function close() {
    closed = true;
    interrupt();
  }
  // The bridge is queued behind what is already sounding, never over it.
  function handoff(bridge: string, childName?: string) {
    discardUnvoiced();
    const spoken = bridge.trim();
    if (closed || !spoken) {
      emit({ type: "app.speech.handoff.skipped" });
      return;
    }
    const version = revision;
    const id = ++sequence;
    const signal = abort.signal;
    emit({
      type: "app.speech.pending",
      revision: version,
      sequence: id,
      handoff: true,
      handover: true,
    });
    waitUntil(
      (async () => {
        try {
          const data = await speechBase64(
            await synthesizeSphereSpeech(spoken, {
              signal,
              narration: true,
              ...(childName ? { childName } : {}),
            }),
          );
          if (closed || version !== revision) return;
          // Small wire frames avoid control-socket backpressure for longer bridges.
          for (let offset = 0; offset < data.length; offset += WIRE_FRAME)
            emit({
              type: "app.speech.chunk",
              revision: version,
              sequence: id,
              data: data.slice(offset, offset + WIRE_FRAME),
              final: offset + WIRE_FRAME >= data.length,
              handoff: true,
            });
        } catch (error) {
          if (closed || version !== revision) return;
          // An unknown paid result is never replayed: the music carries the transition.
          interrupt();
          emit({ type: "app.speech.handoff.skipped" });
          emit({
            type: "app.error",
            error: {
              message: error instanceof Error ? error.message : "Голос Яндекса недоступен.",
            },
          });
        }
      })(),
    );
  }
  return {
    beginReply,
    text,
    audio,
    endReply,
    cancelReply,
    interrupt,
    close,
    handoff,
    hold,
    release,
    discardUnvoiced,
  };
}
