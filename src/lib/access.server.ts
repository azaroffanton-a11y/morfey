// Sign-in on the service's own backend: a six-digit code sent to the address, exchanged once
// for a session key. The database keeps only hashes and decides every limit itself.
import { createHash, randomBytes, randomInt } from "node:crypto";
import { createElement } from "react";
import { accessRoutine } from "./db.server";

export type CodeRequest = "sent" | "wait" | "limit" | "invalid" | "failed";
export type Account = { id: string; email: string };

const hash = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");
const cleaned = (email: string) => email.trim().toLowerCase();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function letter(code: string) {
  const [{ render }, { MagicLinkEmail }] = await Promise.all([
    import("@react-email/render"),
    import("./email-templates/magic-link"),
  ]);
  const element = createElement(MagicLinkEmail, { token: code });
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true })]);
  return { subject: "Код для входа в Морфея", html, text };
}

// Registers a code and sends its letter. `address` is the caller's network address as the
// front server reports it; it only spreads the sending limit.
export async function requestCode(email: string, address: string): Promise<CodeRequest> {
  const to = cleaned(email);
  if (to.length > 320 || !EMAIL.test(to)) return "invalid";
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const codeHash = hash(`${to}:${code}`);
  const issued = await accessRoutine("issue_code", {
    p_email: to,
    p_code_hash: codeHash,
    p_address: address,
  });
  if (issued.error) return "failed";
  if (issued.data !== "sent")
    return issued.data === "wait" || issued.data === "limit" || issued.data === "invalid"
      ? issued.data
      : "failed";
  try {
    const { sendMail } = await import("./mail.server");
    await sendMail({ to, ...(await letter(code)) });
    return "sent";
  } catch {
    await accessRoutine("withdraw_code", { p_email: to, p_code_hash: codeHash });
    return "failed";
  }
}

// The right code, once, opens a session: its key goes to the device and is never stored here.
export async function confirmCode(
  email: string,
  code: string,
  address: string,
): Promise<(Account & { token: string }) | null> {
  const to = cleaned(email);
  if (!/^\d{6}$/.test(code) || !EMAIL.test(to)) return null;
  const token = randomBytes(32).toString("base64url");
  const redeemed = await accessRoutine("redeem_code", {
    p_email: to,
    p_code_hash: hash(`${to}:${code}`),
    p_token_hash: hash(token),
    p_address: address,
  });
  if (redeemed.error) throw new Error("Sign-in is unavailable", { cause: redeemed.error });
  return typeof redeemed.data === "string" ? { id: redeemed.data, email: to, token } : null;
}

// The account behind a session key, or null when the key is unknown or has expired. A
// database that does not answer throws: that is not a sign-out.
export async function sessionAccount(token: string): Promise<Account | null> {
  if (token.length < 32 || token.length > 128) return null;
  const found = await accessRoutine("session_account", { p_token_hash: hash(token) });
  if (found.error) throw new Error("Sign-in is unavailable", { cause: found.error });
  const value = found.data as { id?: unknown; email?: unknown } | null;
  return value && typeof value.id === "string" && typeof value.email === "string"
    ? { id: value.id, email: value.email }
    : null;
}

export async function endSession(token: string): Promise<void> {
  const ended = await accessRoutine("end_session", { p_token_hash: hash(token) });
  if (ended.error) throw new Error("Sign-out is unavailable", { cause: ended.error });
}
