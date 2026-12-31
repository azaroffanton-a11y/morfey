import { eveningLog } from "./evening-log.server";

// A request to the account's backend that never answers must fail, not hold its caller:
// a silent connection must not leave a story job waiting for database abandonment.
export const BACKEND_LIMIT_MS = 20_000;
// Recordings travel as whole files and may take longer than a query.
export const BACKEND_FILE_LIMIT_MS = 60_000;
// An answer slower than this is written to the journal even when it succeeds.
export const BACKEND_SLOW_MS = 1_500;
export const BACKEND_FILE_SLOW_MS = 4_000;

function pathParts(input: RequestInfo | URL) {
  const address = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  try {
    return new URL(address).pathname.split("/").filter(Boolean);
  } catch {
    return [];
  }
}

const isFile = (input: RequestInfo | URL) => pathParts(input)[0] === "storage";

export const backendLimit = (input: RequestInfo | URL) =>
  isFile(input) ? BACKEND_FILE_LIMIT_MS : BACKEND_LIMIT_MS;

// Only the kind of call is named: file paths carry account ids.
const STORAGE_ACTIONS = new Set(["sign", "list", "info"]);
function backendArea(parts: string[]) {
  if (parts[0] === "rest") return parts.slice(2, 4).join("/");
  if (parts[0] === "storage")
    return `storage/${STORAGE_ACTIONS.has(parts[3] ?? "") ? parts[3] : "file"}`;
  return parts[0] ?? "unknown";
}

// The network's own name for a failure, without its message.
function failureCode(error: unknown) {
  const read = (value: unknown, key: string) =>
    typeof value === "object" && value !== null ? (value as Record<string, unknown>)[key] : undefined;
  for (const value of [read(read(error, "cause"), "code"), read(error, "code"), read(error, "name")])
    if (typeof value === "string" && value) return value;
  return "unknown";
}

// The limit covers the whole exchange, body included, and joins the caller's own signal.
// Every failed, refused or slow request leaves one journal line with its duration.
export function boundedFetch(
  limitFor: (input: RequestInfo | URL) => number = backendLimit,
  send: typeof fetch = fetch,
) {
  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const limit = AbortSignal.timeout(limitFor(input));
    const started = Date.now();
    const area = backendArea(pathParts(input));
    const method = init?.method ?? "GET";
    try {
      const response = await send(input, {
        ...init,
        signal: init?.signal ? AbortSignal.any([init.signal, limit]) : limit,
      });
      const ms = Date.now() - started;
      if (response.status >= 500 || ms >= (isFile(input) ? BACKEND_FILE_SLOW_MS : BACKEND_SLOW_MS))
        eveningLog("backend", {
          area,
          method,
          ms,
          outcome: response.status >= 500 ? "refused" : "slow",
          status: response.status,
        });
      return response;
    } catch (error) {
      if (limit.aborted) console.error("Backend request timed out", { area });
      eveningLog("backend", {
        area,
        method,
        ms: Date.now() - started,
        outcome: limit.aborted ? "timeout" : init?.signal?.aborted ? "cancelled" : "failed",
        ...(limit.aborted || init?.signal?.aborted ? {} : { cause: failureCode(error) }),
      });
      throw error;
    }
  };
}
