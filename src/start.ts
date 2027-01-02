import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { attachAccount } from "@/lib/account.middleware";

const errorMiddleware = createMiddleware().server(async ({ next, request }) => {
  if (new URL(request.url).pathname.startsWith("/lovable/")) return next();
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

// requestMiddleware runs on every request; functionMiddleware only on server functions, where
// client sendContext is unvalidated input. Append to these arrays, never replace them.
// attachAccount intentionally replaces the generated bearer attacher: it sends the signed-in
// account's key of whichever backend this build talks to, which requireOwner verifies.
export const startInstance = createStart(() => ({
  functionMiddleware: [attachAccount],
  requestMiddleware: [errorMiddleware, csrfMiddleware],
  // Universe state lives in the browser; render pages client-side to avoid hydration mismatches.
  defaultSsr: false,
}));
