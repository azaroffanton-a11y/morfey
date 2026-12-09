import { AsyncLocalStorage } from "node:async_hooks";

// The host ends a request's work when its client disconnects unless the work is handed
// to the execution context. Route handlers cannot see that context, so the server entry
// carries it here for the length of the request.
type Execution = { waitUntil(task: Promise<unknown>): void };
const current = new AsyncLocalStorage<Execution>();

export function withExecution<T>(ctx: unknown, work: () => T): T {
  const waitUntil = (ctx as Partial<Execution> | null | undefined)?.waitUntil;
  if (typeof waitUntil !== "function") return work();
  return current.run({ waitUntil: (task) => waitUntil.call(ctx, task) }, work);
}

// Lets the task outlive the response for the short grace the host allows.
export function keepAlive(task: Promise<unknown>) {
  current.getStore()?.waitUntil(task.catch(() => {}));
}
