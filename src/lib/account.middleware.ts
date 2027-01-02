import { createMiddleware } from "@tanstack/react-start";
import { accountToken } from "./account";

// Registered globally in src/start.ts: every server function call from the browser carries
// the signed-in account's key.
export const attachAccount = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const token = await accountToken();
  return next({ headers: token ? { Authorization: `Bearer ${token}` } : {} });
});
