// The application's own data gateway: one PostgreSQL connection, the same call shape the
// service was written against. Every read and write runs as the verified account, which the
// routines and row security read from the transaction setting `request.account`.
import postgres, { type PostgresType } from "postgres";

// Names come from application code, never from a caller: anything else is refused outright.
const IDENT = /^[a-z_][a-z0-9_]*$/;

// Dates come back as the text the server sent, exactly as the old cloud returned them, so the
// prose and the journal keep comparing them as strings.
const DATE_OID: Record<string, PostgresType<string>> = {
  "1184": { from: [1184], parse: (x: string) => x }, // timestamptz
  "1114": { from: [1114], parse: (x: string) => x }, // timestamp
  "1082": { from: [1082], parse: (x: string) => x }, // date
};

export const STATEMENT_LIMIT_MS = 20_000;

let pool: postgres.Sql | undefined;

function db(): postgres.Sql {
  if (!pool) {
    const url = process.env["DATABASE_URL"];
    if (!url) throw new Error("DATABASE_URL is not set");
    pool = postgres(url, {
      max: 10,
      onnotice: () => {},
      types: DATE_OID,
      connect_timeout: 5,
      // The database is on the same machine: a statement that runs this long is a fault.
      connection: { statement_timeout: STATEMENT_LIMIT_MS },
    });
  }
  return pool;
}

// Releases the pool; only the tests and a shutting-down process need it.
export async function closeDb(): Promise<void> {
  const current = pool;
  pool = undefined;
  if (current) await current.end();
}

export type Result<T> = { data: T; error: Error | null };

type Value = unknown;

// A value is handed to the driver as it is: the server decides each parameter's type from the
// query — a routine's argument, a column, a comparison — and serialises objects as jsonb.
function bindValue(value: Value): unknown {
  return value === undefined ? null : value;
}

function column(name: string): string {
  if (!IDENT.test(name)) throw new Error(`Invalid column name: ${name}`);
  return `"${name}"`;
}

function table(name: string): string {
  if (!IDENT.test(name)) throw new Error(`Invalid table name: ${name}`);
  return `"public"."${name}"`;
}

// Runs one statement as the account, for one transaction: the setting is local, so a pooled
// connection never carries an identity into the next request.
async function as<T>(owner: string, work: (tx: postgres.TransactionSql) => Promise<T>): Promise<T> {
  return db().begin(async (tx) => {
    await tx`SELECT set_config('request.account', ${owner}, true)`;
    return work(tx);
  });
}

type Mode = "select" | "update";

// The chainable reader the service already calls. It stays idle until awaited, then builds one
// statement and runs it as the account.
class Query {
  private readonly owner: string;
  private readonly source: string;
  private mode: Mode = "select";
  private columns = "*";
  private readonly sets: string[] = [];
  private readonly filters: string[] = [];
  private readonly orders: string[] = [];
  private limitClause = "";
  private wantSingle = false;
  private wantMaybeSingle = false;
  private readonly params: unknown[] = [];
  private index = 0;

  constructor(owner: string, source: string) {
    this.owner = owner;
    this.source = table(source);
  }

  private bind(value: Value): string {
    this.params.push(bindValue(value));
    return `$${++this.index}`;
  }

  select(columns: string): this {
    this.mode = "select";
    this.columns =
      columns === "*"
        ? "*"
        : columns
            .split(",")
            .map((part) => part.trim())
            .map(column)
            .join(", ");
    return this;
  }

  update(values: Record<string, Value>): this {
    this.mode = "update";
    this.sets.push(
      ...Object.entries(values).map(([key, value]) => `${column(key)} = ${this.bind(value)}`),
    );
    return this;
  }

  eq(name: string, value: Value): this {
    this.filters.push(`${column(name)} = ${this.bind(value)}`);
    return this;
  }

  neq(name: string, value: Value): this {
    this.filters.push(`${column(name)} <> ${this.bind(value)}`);
    return this;
  }

  gte(name: string, value: Value): this {
    this.filters.push(`${column(name)} >= ${this.bind(value)}`);
    return this;
  }

  not(name: string, operator: string, value: Value): this {
    if (operator === "is" && value === null) this.filters.push(`${column(name)} IS NOT NULL`);
    else throw new Error(`Unsupported filter: not ${operator}`);
    return this;
  }

  order(name: string, options?: { ascending?: boolean }): this {
    this.orders.push(`${column(name)} ${options?.ascending === false ? "DESC" : "ASC"}`);
    return this;
  }

  limit(count: number): this {
    this.limitClause = `LIMIT ${Math.trunc(Number(count))}`;
    return this;
  }

  range(from: number, to: number): this {
    const start = Math.trunc(Number(from));
    const end = Math.trunc(Number(to));
    this.limitClause = `LIMIT ${end - start + 1} OFFSET ${start}`;
    return this;
  }

  single(): this {
    this.wantSingle = true;
    return this;
  }

  maybeSingle(): this {
    this.wantMaybeSingle = true;
    return this;
  }

  // Awaiting the reader is what runs it; until then nothing has touched the database.
  then<R1 = Result<unknown>, R2 = never>(
    onfulfilled?: ((value: Result<unknown>) => R1 | PromiseLike<R1>) | null,
    onrejected?: ((reason: unknown) => R2 | PromiseLike<R2>) | null,
  ): Promise<R1 | R2> {
    return this.run().then(onfulfilled, onrejected);
  }

  private async run(): Promise<Result<unknown>> {
    const where = this.filters.length ? `WHERE ${this.filters.join(" AND ")}` : "";
    const order = this.orders.length ? `ORDER BY ${this.orders.join(", ")}` : "";
    const statement =
      this.mode === "select"
        ? `SELECT ${this.columns} FROM ${this.source} ${where} ${order} ${this.limitClause}`.trim()
        : `UPDATE ${this.source} SET ${this.sets.join(", ")} ${where}`.trim();
    try {
      // The driver takes the values as JSON; their concrete type is decided by the server.
      const rows = await as(this.owner, (tx) => tx.unsafe(statement, this.params as never[]));
      if (this.mode === "update") return { data: null, error: null };
      if (this.wantSingle) {
        if (rows.length !== 1)
          return {
            data: null,
            error: new Error(rows.length === 0 ? "no rows returned" : "more than one row returned"),
          };
        return { data: rows[0], error: null };
      }
      if (this.wantMaybeSingle) return { data: rows[0] ?? null, error: null };
      return { data: rows, error: null };
    } catch (failure) {
      return { data: null, error: failure instanceof Error ? failure : new Error(String(failure)) };
    }
  }
}

// Calls one routine with named arguments and returns its single value. With an account the
// call runs as that account; without one it runs as nobody, which only sign-in needs.
async function invoke(
  owner: string | null,
  schema: "public" | "auth",
  name: string,
  args: Record<string, Value>,
): Promise<Result<unknown>> {
  if (!IDENT.test(name)) return { data: null, error: new Error(`Invalid function: ${name}`) };
  const parts: string[] = [];
  const params: unknown[] = [];
  let index = 0;
  for (const [key, value] of Object.entries(args)) {
    if (value === undefined) continue;
    if (!IDENT.test(key)) return { data: null, error: new Error(`Invalid argument: ${key}`) };
    parts.push(`"${key}" => $${++index}`);
    params.push(bindValue(value));
  }
  const statement = `SELECT ${schema}.${name}(${parts.join(", ")})`;
  try {
    const rows = owner
      ? await as(owner, (tx) => tx.unsafe(statement, params as never[]))
      : await db().unsafe(statement, params as never[]);
    const row = rows[0] as Record<string, unknown> | undefined;
    let data: unknown = null;
    if (row) {
      const key = Object.keys(row)[0];
      if (key !== undefined) data = row[key];
    }
    return { data, error: null };
  } catch (failure) {
    return { data: null, error: failure instanceof Error ? failure : new Error(String(failure)) };
  }
}

// A client bound to one verified account. `from` reads and writes tables under row security;
// `rpc` calls the routines that own every privileged write.
export function createDb(owner: string) {
  return {
    from(source: string): Query {
      return new Query(owner, source);
    },
    rpc(name: string, args: Record<string, Value> = {}): Promise<Result<unknown>> {
      return invoke(owner, "public", name, args);
    },
  };
}

export type Db = ReturnType<typeof createDb>;

// Sign-in happens before any account is known. Only the access routines are reachable this
// way, and they decide everything themselves from the hashes they are handed.
export type AccessRoutine =
  | "issue_code"
  | "withdraw_code"
  | "redeem_code"
  | "session_account"
  | "end_session";

export function accessRoutine(name: AccessRoutine, args: Record<string, Value>) {
  return invoke(null, "auth", name, args);
}
