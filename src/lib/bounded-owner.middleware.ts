import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// The generated identity check stays first. Only the verified owner's transport changes:
// narration downloads, recovery and position saves must not wait on a silent backend.
export const requireBoundedOwner = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ next }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { createBoundedOwnerClient } = await import("./parent-chat.server");
    const authorization = getRequest().headers.get("authorization");
    if (!authorization) throw new Error("Unauthorized");
    return next({ context: { supabase: createBoundedOwnerClient(authorization) } });
  });
