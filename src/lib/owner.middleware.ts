import { createMiddleware } from "@tanstack/react-start";

// Every private server function starts here: the caller's key becomes a verified account and
// that account's own data client, or the call is refused.
export const requireOwner = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const { getRequest } = await import("@tanstack/react-start/server");
  const { verifiedOwner } = await import("./owner.server");
  const owner = await verifiedOwner(getRequest().headers.get("authorization"));
  if (!owner) throw new Error("Unauthorized");
  return next({ context: { supabase: owner.client, userId: owner.userId } });
});
