import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { migrate } from "../../db/migrate";

// Runs against a throwaway PostgreSQL, like the gateway's own test: TEST_DATABASE_URL names a
// superuser connection. Letters are caught here instead of leaving.
const admin = process.env["TEST_DATABASE_URL"];
const name = `morfey_access_${randomUUID().replaceAll("-", "")}`;
const role = `${name}_app`;

const mail = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("./mail.server", () => ({ sendMail: mail.send }));

describe.skipIf(!admin)("sign-in by an emailed code", () => {
  const target = (user?: string) => {
    const url = new URL(admin ?? "postgres://localhost");
    url.pathname = `/${name}`;
    if (user) url.username = user;
    return url.toString();
  };
  let owner: postgres.Sql;
  const lastCode = () => {
    const text = (mail.send.mock.calls.at(-1)?.[0] as { text: string }).text;
    const code = /\b\d{6}\b/.exec(text)?.[0];
    if (!code) throw new Error("no code in the letter");
    return code;
  };
  // The next letter may be asked for at once.
  const rested = (email: string) =>
    owner`UPDATE auth.access_codes SET sent_at = now() - interval '2 minutes' WHERE email = ${email}`;

  beforeAll(async () => {
    const root = postgres(admin ?? "", { max: 1, onnotice: () => {} });
    await root.unsafe(`CREATE DATABASE ${name}`);
    await root.unsafe(
      `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF; END $$`,
    );
    await root.unsafe(`CREATE ROLE ${role} LOGIN IN ROLE authenticated`);
    await root.end();
    await migrate(target());
    owner = postgres(target(), { max: 1, onnotice: () => {} });
    process.env["DATABASE_URL"] = target(role);
  });

  afterAll(async () => {
    const { closeDb } = await import("./db.server");
    await closeDb();
    await owner?.end();
    const cleaner = postgres(admin ?? "", { max: 1, onnotice: () => {} });
    await cleaner.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await cleaner.unsafe(`DROP ROLE IF EXISTS ${role}`);
    await cleaner.end();
    delete process.env["DATABASE_URL"];
  });

  beforeEach(() => {
    mail.send.mockReset();
    mail.send.mockResolvedValue(undefined);
  });

  it("the code from the letter opens a session once, and the same account on return", async () => {
    const { requestCode, confirmCode, sessionAccount, endSession } = await import("./access.server");
    expect(await requestCode(" Parent@Example.com ", "10.0.0.1")).toBe("sent");
    expect(mail.send.mock.calls[0]?.[0]).toMatchObject({ to: "parent@example.com" });
    const code = lastCode();

    const session = await confirmCode("parent@example.com", code, "10.0.0.1");
    expect(session?.email).toBe("parent@example.com");
    expect(await sessionAccount(session?.token ?? "")).toEqual({
      id: session?.id,
      email: "parent@example.com",
    });
    // The same code never works twice.
    expect(await confirmCode("parent@example.com", code, "10.0.0.1")).toBeNull();

    await rested("parent@example.com");
    expect(await requestCode("parent@example.com", "10.0.0.1")).toBe("sent");
    const again = await confirmCode("parent@example.com", lastCode(), "10.0.0.1");
    expect(again?.id).toBe(session?.id);
    expect(again?.token).not.toBe(session?.token);

    await endSession(session?.token ?? "");
    expect(await sessionAccount(session?.token ?? "")).toBeNull();
    expect(await sessionAccount(again?.token ?? "")).not.toBeNull();
  });

  it("keeps neither the code nor the session key", async () => {
    const { requestCode, confirmCode } = await import("./access.server");
    expect(await requestCode("secret@example.com", "10.0.0.2")).toBe("sent");
    const code = lastCode();
    const codes = await owner`SELECT code_hash FROM auth.access_codes WHERE email = 'secret@example.com'`;
    expect(codes[0]?.["code_hash"]).not.toContain(code);
    const session = await confirmCode("secret@example.com", code, "10.0.0.2");
    const sessions = await owner`SELECT token_hash FROM auth.sessions WHERE user_id = ${session?.id ?? ""}`;
    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.["token_hash"]).not.toBe(session?.token);
  });

  it("refuses a wrong, an expired and a foreign code, and an unknown or expired session", async () => {
    const { requestCode, confirmCode, sessionAccount } = await import("./access.server");
    expect(await requestCode("a@example.com", "10.0.0.3")).toBe("sent");
    const code = lastCode();
    const wrong = code === "000000" ? "000001" : "000000";
    expect(await confirmCode("a@example.com", wrong, "10.0.0.3")).toBeNull();
    expect(await confirmCode("b@example.com", code, "10.0.0.3")).toBeNull();
    await owner`UPDATE auth.access_codes SET expires_at = now() - interval '1 second' WHERE email = 'a@example.com'`;
    expect(await confirmCode("a@example.com", code, "10.0.0.3")).toBeNull();
    expect(await owner`SELECT 1 FROM auth.users WHERE email IN ('a@example.com', 'b@example.com')`).toHaveLength(0);

    expect(await sessionAccount("x".repeat(43))).toBeNull();
    await rested("a@example.com");
    expect(await requestCode("a@example.com", "10.0.0.3")).toBe("sent");
    const session = await confirmCode("a@example.com", lastCode(), "10.0.0.3");
    await owner`UPDATE auth.sessions SET expires_at = now() - interval '1 second' WHERE user_id = ${session?.id ?? ""}`;
    expect(await sessionAccount(session?.token ?? "")).toBeNull();
  });

  it("stops guessing after ten wrong codes from one address, even for the right one", async () => {
    const { requestCode, confirmCode } = await import("./access.server");
    expect(await requestCode("guess@example.com", "10.0.0.4")).toBe("sent");
    const code = lastCode();
    const wrong = code === "111111" ? "222222" : "111111";
    for (let attempt = 0; attempt < 10; attempt++)
      expect(await confirmCode("guess@example.com", wrong, "10.0.0.4")).toBeNull();
    expect(await confirmCode("guess@example.com", code, "10.0.0.4")).toBeNull();
    // Another device of the same parent is not locked out by it.
    expect((await confirmCode("guess@example.com", code, "10.0.0.5"))?.email).toBe("guess@example.com");
  });

  it("sends one letter a minute and withdraws a code whose letter failed", async () => {
    const { requestCode } = await import("./access.server");
    expect(await requestCode("slow@example.com", "10.0.0.6")).toBe("sent");
    expect(await requestCode("slow@example.com", "10.0.0.6")).toBe("wait");
    expect(mail.send).toHaveBeenCalledTimes(1);
    expect(await requestCode("not an address", "10.0.0.6")).toBe("invalid");

    mail.send.mockRejectedValueOnce(new Error("down"));
    expect(await requestCode("lost@example.com", "10.0.0.6")).toBe("failed");
    expect(await owner`SELECT 1 FROM auth.access_codes WHERE email = 'lost@example.com'`).toHaveLength(0);
    expect(await requestCode("lost@example.com", "10.0.0.6")).toBe("sent");
  });

  it("an account's session reads only that account through the gateway", async () => {
    const { requestCode, confirmCode } = await import("./access.server");
    const { verifiedOwner } = await import("./owner.server");
    expect(await requestCode("own@example.com", "10.0.0.7")).toBe("sent");
    const session = await confirmCode("own@example.com", lastCode(), "10.0.0.7");
    const verified = await verifiedOwner(`Bearer ${session?.token ?? ""}`);
    expect(verified?.userId).toBe(session?.id);
    const introduced = await verified?.client.rpc("complete_introduction", {
      p_name: "Миша",
      p_age: 6,
      p_interests: ["космос"],
    } as never);
    expect(introduced?.error).toBeNull();
    const rows = await verified?.client.from("child_profiles").select("user_id");
    expect(rows?.data).toEqual([{ user_id: session?.id }]);
    expect(await verifiedOwner("Bearer nobody-holds-this-key-0000000000000000")).toBeNull();
    expect(await verifiedOwner(null)).toBeNull();
  });
});
