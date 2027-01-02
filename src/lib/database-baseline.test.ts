import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "../../db/migrate";

// Runs against a throwaway PostgreSQL: TEST_DATABASE_URL names a superuser connection to
// a server where this test may create and drop its own database and login role.
const admin = process.env["TEST_DATABASE_URL"];
const name = `morfey_test_${randomUUID().replaceAll("-", "")}`;
const role = `${name}_app`;

describe.skipIf(!admin)("own database baseline", () => {
  const target = (user?: string) => {
    const url = new URL(admin ?? "postgres://localhost");
    url.pathname = `/${name}`;
    if (user) url.username = user;
    return url.toString();
  };
  let app: ReturnType<typeof postgres>;
  let owner: ReturnType<typeof postgres>;

  // What the application does for every request: the verified account, for one transaction.
  const as = <T>(account: string | null, work: (sql: postgres.TransactionSql) => Promise<T>) =>
    app.begin(async (sql) => {
      if (account) await sql`SELECT set_config('request.account', ${account}, true)`;
      return work(sql);
    });
  const account = async (email: string) => {
    const rows = await owner<{ id: string }[]>`INSERT INTO auth.users (email) VALUES (${email}) RETURNING id`;
    const id = rows[0]?.id;
    if (!id) throw new Error("no account");
    return id;
  };

  beforeAll(async () => {
    const root = postgres(admin ?? "", { max: 1, onnotice: () => {} });
    await root.unsafe(`CREATE DATABASE ${name}`);
    await root.unsafe(`DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF; END $$`);
    await root.unsafe(`CREATE ROLE ${role} LOGIN IN ROLE authenticated`);
    await root.end();
    expect(await migrate(target())).toEqual(["0001_baseline.sql", "0002_access.sql", "0003_retire_world.sql", "0004_account_cleanup_order.sql"]);
    owner = postgres(target(), { max: 1, onnotice: () => {} });
    app = postgres(target(role), { max: 2, onnotice: () => {} });
  });

  afterAll(async () => {
    await app?.end();
    await owner?.end();
    const root = postgres(admin ?? "", { max: 1, onnotice: () => {} });
    await root.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await root.unsafe(`DROP ROLE IF EXISTS ${role}`);
    await root.end();
  });

  it("applies each migration once", async () => {
    expect(await migrate(target())).toEqual([]);
  });

  it("shows an account only its own data", async () => {
    const [first, second] = [await account("first@example.com"), await account("second@example.com")];
    await as(first, (sql) => sql`SELECT public.complete_introduction('Миша', 6, '["роботы"]'::jsonb)`);
    await as(second, (sql) => sql`SELECT public.complete_introduction('Саша', 8, '["море"]'::jsonb)`);

    const seen = await as(first, (sql) => sql<{ user_id: string }[]>`SELECT user_id FROM public.child_profiles`);
    expect(seen.map((row) => row.user_id)).toEqual([first]);
    const universe = await as(first, (sql) => sql<{ world: { child: { name: string } } }[]>`SELECT public.read_universe() AS world`);
    expect(universe[0]?.world.child.name).toBe("Миша");
    const tags = await as(second, (sql) => sql<{ text: string }[]>`SELECT text FROM public.knowledge_tags`);
    expect(tags.map((row) => row.text)).toEqual(["море"]);

    // Changing another account's row touches nothing.
    const changed = await as(second, (sql) => sql`UPDATE public.child_profiles SET data = '{}'::jsonb WHERE user_id = ${first}`);
    expect(changed.count).toBe(0);
  });

  it("gives nothing to a request without an account", async () => {
    const rows = await as(null, (sql) => sql`SELECT 1 FROM public.child_profiles`);
    expect(rows).toHaveLength(0);
    await expect(as(null, (sql) => sql`SELECT public.read_universe()`)).rejects.toThrow("Unauthorized");
    await expect(as(null, (sql) => sql`SELECT public.mutate_knowledge('k', 'fact', 'x', false)`)).rejects.toThrow("UNAUTHORIZED");
  });

  it("keeps direct writes and the account list away from the application role", async () => {
    const id = await account("third@example.com");
    await expect(as(id, (sql) => sql`INSERT INTO public.stories VALUES (${id}, 's', 0, '{}'::jsonb)`)).rejects.toThrow("permission denied");
    await expect(as(id, (sql) => sql`SELECT email FROM auth.users`)).rejects.toThrow("permission denied");
  });

  it("holds nothing of the retired fairy-tale universe", async () => {
    const rows = await owner<{ name: string }[]>`
      SELECT tablename AS name FROM pg_tables WHERE schemaname = 'public'
      UNION ALL SELECT proname FROM pg_proc WHERE pronamespace = 'public'::regnamespace`;
    const names = rows.map((row) => row.name);
    for (const retired of ["characters", "locations", "artifacts", "world_memory", "story_entities", "story_scenes", "write_universe"])
      expect(names).not.toContain(retired);
    expect(names).toContain("stories");
  });

  it("saves a tale for its owner and refuses another account's request", async () => {
    const [teller, other] = [await account("teller@example.com"), await account("other@example.com")];
    const run = randomUUID();
    await as(teller, (sql) => sql`SELECT public.complete_introduction('Лёша', 5, '[]'::jsonb)`);
    await as(teller, (sql) => sql`SELECT public.begin_voice_dialogue(${run})`);
    await as(teller, (sql) => sql`SELECT public.request_sphere_story(${run}, 'про вертолёт')`);
    await expect(as(other, (sql) => sql`SELECT public.claim_sphere_story(${teller}, ${run}, 0)`)).rejects.toThrow("UNAUTHORIZED");

    const claimed = await as(teller, (sql) => sql<{ job: string }[]>`SELECT public.claim_sphere_story(${teller}, ${run}, 0) AS job`);
    const job = claimed[0]?.job;
    expect(job).toBeTruthy();
    const world = { stories: [{ id: "tale", scenes: [{ text: "Раз" }, { text: "Два" }] }] };
    await as(teller, (sql) => sql`SELECT public.finish_sphere_story_with_narration(${teller}, ${run}, ${job ?? null}, ${sql.json(world)}, 'tale', 'ready')`);

    const saved = await as(teller, (sql) => sql<{ status: string; story_id: string }[]>`SELECT status, story_id FROM public.sphere_story_requests`);
    expect(saved).toEqual([{ status: "saved", story_id: "tale" }]);
    const narration = await as(teller, (sql) => sql<{ path: string }[]>`SELECT path FROM public.story_narration`);
    expect(narration[0]?.path).toBe(`${teller}/${job}/0.mp3`);
    expect(await as(other, (sql) => sql`SELECT 1 FROM public.stories`)).toHaveLength(0);
    await as(teller, (sql) => sql`SELECT public.update_voice_dialogue(${run}, '', 'closed')`);
    await as(teller, (sql) => sql`SELECT public.clear_account_data('account')`);
    expect(await as(teller, (sql) => sql`SELECT 1 FROM public.stories`)).toHaveLength(0);
    expect(await as(teller, (sql) => sql`SELECT 1 FROM public.child_voice_sessions`)).toHaveLength(0);
    await as(teller, (sql) => sql`SELECT public.delete_own_account()`);
    expect(await owner`SELECT 1 FROM auth.users WHERE id = ${teller}`).toHaveLength(0);
  });

  it("removes an account only after its data is cleared", async () => {
    const id = await account("leaving@example.com");
    await as(id, (sql) => sql`SELECT public.complete_introduction('Аня', 7, '[]'::jsonb)`);
    await expect(as(id, (sql) => sql`SELECT public.delete_own_account()`)).rejects.toThrow("DATA_REMAINS");
    await as(id, (sql) => sql`SELECT public.clear_account_data('account')`);
    await as(id, (sql) => sql`SELECT public.delete_own_account()`);
    expect(await owner`SELECT 1 FROM auth.users WHERE id = ${id}`).toHaveLength(0);
  });
});
