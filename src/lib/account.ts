// The signed-in account as the browser knows it: one small surface over whichever backend
// this build talks to. The service's own backend keeps a session key on the device; the
// preview keeps the managed cloud's session. Every private request sends the key as a bearer.
import {
  confirmAccessCode,
  currentAccount,
  endAccountSession,
  requestAccessCode,
} from "./access.functions";
import type { AccessFailure } from "./access-messages";

export type AccountUser = { id: string; email: string | null };
type Listener = (user: AccountUser | null) => void;

const OWN = import.meta.env["VITE_ACCOUNT"] === "own";
const cloud = async () => (await import("@/integrations/supabase/client")).supabase;

const KEY = "morfey.session";
type Stored = { token: string; id: string; email: string };
const listeners = new Set<Listener>();
let listening = false;

function stored(): Stored | null {
  if (typeof window === "undefined") return null;
  try {
    const value = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Partial<Stored> | null;
    return value &&
      typeof value.token === "string" &&
      typeof value.id === "string" &&
      typeof value.email === "string"
      ? { token: value.token, id: value.id, email: value.email }
      : null;
  } catch {
    return null;
  }
}

const userOf = (session: Stored | null): AccountUser | null =>
  session ? { id: session.id, email: session.email } : null;

function keep(session: Stored | null) {
  try {
    if (session) window.localStorage.setItem(KEY, JSON.stringify(session));
    else window.localStorage.removeItem(KEY);
  } catch {
    // Storage can be refused (private mode): the account then lasts for this page only.
  }
  for (const listener of listeners) listener(userOf(session));
}

// A failure the sign-in screen can name; never a provider message.
const failure = (value: AccessFailure) => value;

/** The key private requests carry, or null when nobody is signed in. */
export async function accountToken(): Promise<string | null> {
  if (OWN) return stored()?.token ?? null;
  const { data } = await (await cloud()).auth.getSession();
  return data.session?.access_token ?? null;
}

/** The account, confirmed by the server; null when nobody is signed in. */
export async function accountUser(): Promise<AccountUser | null> {
  if (!OWN) {
    const { data } = await (await cloud()).auth.getUser();
    return data.user ? { id: data.user.id, email: data.user.email ?? null } : null;
  }
  const session = stored();
  if (!session) return null;
  try {
    const { account } = await currentAccount();
    if (!account) {
      if (stored()?.token === session.token) keep(null);
      return null;
    }
    return account;
  } catch {
    // No answer is not a sign-out: the server still checks every request itself.
    return userOf(session);
  }
}

/** Calls the listener when someone signs in or out, here or in another tab. */
export function watchAccount(listener: Listener): () => void {
  if (!OWN) {
    let stop = () => {};
    let stopped = false;
    void cloud().then((supabase) => {
      if (stopped) return;
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        if (!["SIGNED_IN", "SIGNED_OUT", "USER_UPDATED"].includes(event)) return;
        listener(session ? { id: session.user.id, email: session.user.email ?? null } : null);
      });
      stop = () => data.subscription.unsubscribe();
    });
    return () => {
      stopped = true;
      stop();
    };
  }
  listeners.add(listener);
  if (!listening && typeof window !== "undefined") {
    listening = true;
    window.addEventListener("storage", (event) => {
      if (event.key !== KEY) return;
      for (const each of listeners) each(userOf(stored()));
    });
  }
  return () => {
    listeners.delete(listener);
  };
}

/** Sends the letter with a code; throws an AccessFailure when it could not. */
export async function sendAccessCode(email: string): Promise<void> {
  if (!OWN) {
    const { error } = await (await cloud()).auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true, emailRedirectTo: window.location.origin },
    });
    if (error) throw error;
    return;
  }
  let outcome: string;
  try {
    ({ outcome } = await requestAccessCode({ data: { email } }));
  } catch {
    throw failure({ status: 0 });
  }
  if (outcome === "sent") return;
  if (outcome === "wait" || outcome === "limit") throw failure({ code: "over_email_send_rate_limit" });
  if (outcome === "invalid") throw failure({ code: "email_address_invalid" });
  throw failure({});
}

/** Exchanges the code for a session on this device; throws an AccessFailure when refused. */
export async function confirmAccess(email: string, code: string): Promise<void> {
  if (!OWN) {
    const { error } = await (await cloud()).auth.verifyOtp({ email, token: code, type: "email" });
    if (error) throw error;
    return;
  }
  let session: Stored | null;
  try {
    ({ session } = await confirmAccessCode({ data: { email, code } }));
  } catch {
    throw failure({ status: 0 });
  }
  if (!session) throw failure({ code: "otp_expired" });
  keep(session);
}

/** Ends the session on this device; the server forgets the key when it can be reached. */
export async function signOut(): Promise<void> {
  if (!OWN) {
    const { error } = await (await cloud()).auth.signOut();
    if (error) throw error;
    return;
  }
  try {
    await endAccountSession();
  } catch {
    // The device forgets its key either way; an unreachable server lets the session expire.
  }
  keep(null);
}
