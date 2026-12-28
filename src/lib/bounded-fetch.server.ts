// A request to the account's backend that never answers must fail, not hold its caller:
// a silent connection once left a story job waiting until the database abandoned it.
export const BACKEND_LIMIT_MS = 20_000;
// Recordings travel as whole files and may take longer than a query.
export const BACKEND_FILE_LIMIT_MS = 60_000;

function pathParts(input: RequestInfo | URL) {
  const address = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  try {
    return new URL(address).pathname.split("/").filter(Boolean);
  } catch {
    return [];
  }
}

export const backendLimit = (input: RequestInfo | URL) =>
  pathParts(input)[0] === "storage" ? BACKEND_FILE_LIMIT_MS : BACKEND_LIMIT_MS;

// The limit covers the whole exchange, body included, and joins the caller's own signal.
export function boundedFetch(
  limitFor: (input: RequestInfo | URL) => number = backendLimit,
  send: typeof fetch = fetch,
) {
  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const limit = AbortSignal.timeout(limitFor(input));
    try {
      return await send(input, {
        ...init,
        signal: init?.signal ? AbortSignal.any([init.signal, limit]) : limit,
      });
    } catch (error) {
      if (limit.aborted) {
        // Only the kind of call is named: file paths carry account ids.
        const parts = pathParts(input);
        console.error("Backend request timed out", {
          area: parts[0] === "rest" ? parts.slice(2, 4).join("/") : (parts[0] ?? "unknown"),
        });
      }
      throw error;
    }
  };
}
