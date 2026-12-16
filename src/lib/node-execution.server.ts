// Shared between Nitro's entry bundle and the Vite SSR bundle in the same Node process.
const key = Symbol.for("morfey.node.tasks");
type State = { tasks: Set<Promise<unknown>>; draining: boolean };
function state(): State {
  const root = globalThis as typeof globalThis & { [key]?: State };
  return root[key] ??= { tasks: new Set(), draining: false };
}
export function nodeExecution() {
  return { waitUntil(task: Promise<unknown>) {
    const tasks = state().tasks;
    const tracked = task.catch(() => { console.error("Background work failed"); });
    tasks.add(tracked);
    void tracked.finally(() => tasks.delete(tracked));
  } };
}
export function pendingNodeTasks() { return state().tasks.size; }
export function isNodeDraining() { return state().draining; }
export function drainNode() { state().draining = true; }
