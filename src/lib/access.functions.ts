import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Sign-in on the service's own backend. These are open to anyone by nature; every limit is
// kept by the database, and nothing here tells a known address from an unknown one.
async function caller() {
  const { getRequest } = await import("@tanstack/react-start/server");
  const headers = getRequest().headers;
  // The front server on the same machine overwrites this header with the real peer address.
  return {
    address: headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "none",
    authorization: headers.get("authorization"),
  };
}

async function own() {
  const { ownBackend } = await import("./owner.server");
  if (!ownBackend()) throw new Error("Sign-in by the service's own code is not set up here");
}

export const requestAccessCode = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ email: z.string().max(400) }).strict().parse(input),
  )
  .handler(async ({ data }) => {
    await own();
    const { requestCode } = await import("./access.server");
    return { outcome: await requestCode(data.email, (await caller()).address) };
  });

export const confirmAccessCode = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ email: z.string().max(400), code: z.string().max(16) }).strict().parse(input),
  )
  .handler(async ({ data }) => {
    await own();
    const { confirmCode } = await import("./access.server");
    return { session: await confirmCode(data.email, data.code, (await caller()).address) };
  });

// The account of the key this device holds, or null when the key is no longer valid.
export const currentAccount = createServerFn({ method: "GET" }).handler(async () => {
  await own();
  const { bearer } = await import("./owner.server");
  const token = bearer((await caller()).authorization);
  if (!token) return { account: null };
  const { sessionAccount } = await import("./access.server");
  return { account: await sessionAccount(token) };
});

export const endAccountSession = createServerFn({ method: "POST" }).handler(async () => {
  await own();
  const { bearer } = await import("./owner.server");
  const token = bearer((await caller()).authorization);
  if (token) {
    const { endSession } = await import("./access.server");
    await endSession(token);
  }
  return { ok: true };
});
