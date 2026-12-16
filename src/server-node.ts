import server from "./server";
import { nodeExecution } from "./lib/node-execution.server";
// Only the VM build selects this entry; Lovable keeps its original runtime entry.
export default { fetch(request: Request, env: unknown, ctx: unknown) {
  const supplied = ctx as { waitUntil?: unknown } | null | undefined;
  return server.fetch(request, env, typeof supplied?.waitUntil === "function" ? ctx : nodeExecution());
} };
