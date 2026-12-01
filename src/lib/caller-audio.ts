// Caller audio arrives over the voice socket as binary messages whose JavaScript shape
// depends on the runtime: a Blob by default under the standard WebSocket binary type,
// an ArrayBuffer when the socket asks for one, a Buffer (a typed-array view) in Node.
// Shapes are recognised by their internal type, never `instanceof`, which fails for
// objects created in another realm.
export type CallerFrame = Uint8Array | Promise<Uint8Array>;

export function callerAudioFrame(data: unknown): CallerFrame | undefined {
  if (typeof data !== "object" || data === null) return undefined;
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (Object.prototype.toString.call(data) === "[object ArrayBuffer]")
    return new Uint8Array(data as ArrayBuffer);
  const blob = data as Partial<Blob>;
  if (typeof blob.arrayBuffer === "function")
    return blob.arrayBuffer.call(data).then((buffer) => new Uint8Array(buffer));
  return undefined;
}

// Hands frames on in the order they arrived: a frame that is ready waits only behind
// frames that are still being read. An unreadable frame is dropped, never fatal.
export function orderedCallerAudio(forward: (frame: Uint8Array) => void) {
  let pending: Promise<void> | undefined;
  return (frame: CallerFrame) => {
    if (!pending && !("then" in frame)) return forward(frame);
    const next = (pending ?? Promise.resolve()).then(() => frame).then(forward, () => {});
    pending = next;
    void next.finally(() => {
      if (pending === next) pending = undefined;
    });
  };
}
