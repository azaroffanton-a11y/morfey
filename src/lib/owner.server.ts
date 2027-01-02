// Who is calling. Every private request carries a bearer key; this is the one place that
// turns it into a verified account and that account's own data client. On the service's own
// backend the key is a session of its database; in the preview it is the managed cloud's.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { boundedFetch } from "./bounded-fetch.server";

export type Owner = { client: SupabaseClient<Database>; userId: string };

// The service runs on its own database wherever one is configured.
export const ownBackend = () => Boolean(process.env["DATABASE_URL"]);

export const bearer = (authorization: string | null | undefined) =>
  authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() || null : null;

export function createBoundedOwnerClient(authorization: string) {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Сейчас не удалось открыть аккаунт. Попробуйте позже.");
  const send = boundedFetch();
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      headers: { Authorization: authorization ?? "" },
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
          headers.delete("Authorization");
        headers.set("apikey", key);
        return send(input, { ...init, headers });
      },
    },
  });
}

export async function verifiedOwner(authorization: string | null | undefined): Promise<Owner | null> {
  const token = bearer(authorization);
  if (!token) return null;
  if (ownBackend()) {
    const { sessionAccount } = await import("./access.server");
    const account = await sessionAccount(token);
    if (!account) return null;
    const { createDb } = await import("./db.server");
    // The gateway answers the same calls the service was written against.
    return {
      client: createDb(account.id) as unknown as SupabaseClient<Database>,
      userId: account.id,
    };
  }
  if (token.split(".").length !== 3) return null;
  const client = createBoundedOwnerClient(`Bearer ${token}`);
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return null;
  return { client, userId: data.user.id };
}
