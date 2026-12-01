// The voice model folds an instruction that lands while it is composing a reply into
// that very reply, which glues unrelated phrases together. A reminder therefore waits
// until the reply in progress has settled and then shapes the next one. The provider
// reports no end of a reply, so its transcript falling silent stands for it.
export const REPLY_SETTLED_MS = 1200;
// No reply text at all: the model is idle, and the reminder is safe to deliver.
export const REPLY_ABSENT_MS = 3000;

export function createQuietInstructions(send: (content: string) => void) {
  let pending: string | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const arm = (ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const content = pending;
      pending = undefined;
      if (content) send(content);
    }, ms);
  };
  return {
    // A newer reminder replaces one that was not delivered yet: only one is ever due.
    queue(content: string) {
      pending = content;
      arm(REPLY_ABSENT_MS);
    },
    // Called for every piece of reply text the model produces.
    replyHeard() {
      if (pending !== undefined) arm(REPLY_SETTLED_MS);
    },
    clear() {
      pending = undefined;
      clearTimeout(timer);
    },
  };
}
