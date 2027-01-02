import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "../../db/migrate";

// Runs against a throwaway PostgreSQL: TEST_DATABASE_URL names a superuser connection to a
// server where this test may create and drop its own database and login role. The gateway is
// imported only after DATABASE_URL points at that database's application role.
const admin = process.env["TEST_DATABASE_URL"];
const name = `morfey_db_${randomUUID().replaceAll("-", "")}`;
const role = `${name}_app`;

describe.skipIf(!admin)("application data gateway", () => {
  const target = (user?: string) => {
    const url = new URL(admin ?? "postgres://localhost");
    url.pathname = `/${name}`;
    if (user) url.username = user;
    return url.toString();
  };
  let root: postgres.Sql;
  let owner: postgres.Sql;

  const account = async (email: string) => {
    const rows = await owner<{ id: string }[]>`INSERT INTO auth.users (email) VALUES (${email}) RETURNING id`;
    const id = rows[0]?.id;
    if (!id) throw new Error("no account");
    return id;
  };

  beforeAll(async () => {
    root = postgres(admin ?? "", { max: 1, onnotice: () => {} });
    await root.unsafe(`CREATE DATABASE ${name}`);
    await root.unsafe(
      `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF; END $$`,
    );
    await root.unsafe(`CREATE ROLE ${role} LOGIN IN ROLE authenticated`);
    await root.end();
    expect(await migrate(target())).toEqual(["0001_baseline.sql", "0002_access.sql", "0003_retire_world.sql", "0004_account_cleanup_order.sql"]);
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

  it("reads, writes and calls routines as the signed-in account", async () => {
    const { createDb } = await import("./db.server");
    const id = await account("reader@example.com");
    const db = createDb(id);

    const introduced = await db.rpc("complete_introduction", {
      p_name: "Миша",
      p_age: 6,
      p_interests: ["роботы", "космос"],
    });
    expect(introduced.error).toBeNull();

    const universe = await db.rpc("read_universe");
    expect(universe.error).toBeNull();
    expect((universe.data as { child: { name: string } }).child.name).toBe("Миша");

    const profile = await db.from("child_profiles").select("user_id,data").eq("user_id", id);
    expect(profile.error).toBeNull();
    expect((profile.data as { user_id: string }[]).map((row) => row.user_id)).toEqual([id]);

    const single = await db.from("child_profiles").select("data").eq("user_id", id).maybeSingle();
    expect(single.error).toBeNull();
    expect((single.data as { data: { age: number } }).data.age).toBe(6);

    const updated = await db
      .from("child_profiles")
      .update({ data: { name: "Миша", age: 7 } })
      .eq("user_id", id);
    expect(updated.error).toBeNull();
    const after = await db.from("child_profiles").select("data").eq("user_id", id).maybeSingle();
    expect((after.data as { data: { age: number } }).data.age).toBe(7);
  });

  it("reports a routine's refusal through error, not a throw", async () => {
    const { createDb } = await import("./db.server");
    const id = await account("twice@example.com");
    const db = createDb(id);
    await db.rpc("complete_introduction", { p_name: "Аня", p_age: 7, p_interests: [] });
    const again = await db.rpc("complete_introduction", { p_name: "Аня", p_age: 7, p_interests: [] });
    expect(again.data).toBeNull();
    expect(again.error?.message).toContain("ALREADY_COMPLETED");
  });

  it("keeps one account from seeing or changing another's rows", async () => {
    const { createDb } = await import("./db.server");
    const [first, second] = [await account("a@example.com"), await account("b@example.com")];
    const one = createDb(first);
    const two = createDb(second);
    await one.rpc("complete_introduction", { p_name: "Первый", p_age: 5, p_interests: [] });

    const seen = await two.from("child_profiles").select("user_id").eq("user_id", first);
    expect(seen.error).toBeNull();
    expect(seen.data).toEqual([]);

    const touched = await two
      .from("child_profiles")
      .update({ data: { name: "подмена" } })
      .eq("user_id", first);
    expect(touched.error).toBeNull();
    const still = await one.from("child_profiles").select("data").eq("user_id", first).maybeSingle();
    expect((still.data as { data: { name: string } }).data.name).toBe("Первый");
  });

  it("applies order, limit, range and the is-not-null filter", async () => {
    const { createDb } = await import("./db.server");
    const id = await account("talks@example.com");
    const db = createDb(id);
    await db.rpc("complete_introduction", { p_name: "Тим", p_age: 8, p_interests: [] });
    // One evening holds a single active talk, so each is closed before the next is opened.
    for (const run of [randomUUID(), randomUUID(), randomUUID()]) {
      await db.rpc("begin_voice_dialogue", { p_run: run });
      await db.rpc("update_voice_dialogue", {
        p_run: run,
        p_text: `заметка ${run.slice(0, 3)}`,
        p_status: "closed",
        p_opening_interest: "роботы",
      });
    }

    const limited = await db
      .from("child_voice_sessions")
      .select("id")
      .eq("user_id", id)
      .order("created_at", { ascending: false })
      .limit(2);
    expect((limited.data as unknown[]).length).toBe(2);

    const window = await db
      .from("child_voice_sessions")
      .select("id")
      .eq("user_id", id)
      .order("created_at")
      .range(1, 2);
    expect((window.data as unknown[]).length).toBe(2);

    const withInterest = await db
      .from("child_voice_sessions")
      .select("id")
      .eq("user_id", id)
      .not("opening_interest", "is", null)
      .neq("caller_text", "");
    expect((withInterest.data as unknown[]).length).toBe(3);
  });
});
