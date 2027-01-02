import { t as src_default } from "../_libs/postgres.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/db.server-YHtUBO2z.js
var IDENT = /^[a-z_][a-z0-9_]*$/;
var DATE_OID = {
	"1184": {
		from: [1184],
		parse: (x) => x
	},
	"1114": {
		from: [1114],
		parse: (x) => x
	},
	"1082": {
		from: [1082],
		parse: (x) => x
	}
};
var STATEMENT_LIMIT_MS = 2e4;
var pool;
function db() {
	if (!pool) {
		const url = process.env["DATABASE_URL"];
		if (!url) throw new Error("DATABASE_URL is not set");
		pool = src_default(url, {
			max: 10,
			onnotice: () => {},
			types: DATE_OID,
			connect_timeout: 5,
			connection: { statement_timeout: STATEMENT_LIMIT_MS }
		});
	}
	return pool;
}
function bindValue(value) {
	return value === void 0 ? null : value;
}
function column(name) {
	if (!IDENT.test(name)) throw new Error(`Invalid column name: ${name}`);
	return `"${name}"`;
}
function table(name) {
	if (!IDENT.test(name)) throw new Error(`Invalid table name: ${name}`);
	return `"public"."${name}"`;
}
async function as(owner, work) {
	return db().begin(async (tx) => {
		await tx`SELECT set_config('request.account', ${owner}, true)`;
		return work(tx);
	});
}
var Query = class {
	owner;
	source;
	mode = "select";
	columns = "*";
	sets = [];
	filters = [];
	orders = [];
	limitClause = "";
	wantSingle = false;
	wantMaybeSingle = false;
	params = [];
	index = 0;
	constructor(owner, source) {
		this.owner = owner;
		this.source = table(source);
	}
	bind(value) {
		this.params.push(bindValue(value));
		return `$${++this.index}`;
	}
	select(columns) {
		this.mode = "select";
		this.columns = columns === "*" ? "*" : columns.split(",").map((part) => part.trim()).map(column).join(", ");
		return this;
	}
	update(values) {
		this.mode = "update";
		this.sets.push(...Object.entries(values).map(([key, value]) => `${column(key)} = ${this.bind(value)}`));
		return this;
	}
	eq(name, value) {
		this.filters.push(`${column(name)} = ${this.bind(value)}`);
		return this;
	}
	neq(name, value) {
		this.filters.push(`${column(name)} <> ${this.bind(value)}`);
		return this;
	}
	gte(name, value) {
		this.filters.push(`${column(name)} >= ${this.bind(value)}`);
		return this;
	}
	not(name, operator, value) {
		if (operator === "is" && value === null) this.filters.push(`${column(name)} IS NOT NULL`);
		else throw new Error(`Unsupported filter: not ${operator}`);
		return this;
	}
	order(name, options) {
		this.orders.push(`${column(name)} ${options?.ascending === false ? "DESC" : "ASC"}`);
		return this;
	}
	limit(count) {
		this.limitClause = `LIMIT ${Math.trunc(Number(count))}`;
		return this;
	}
	range(from, to) {
		const start = Math.trunc(Number(from));
		const end = Math.trunc(Number(to));
		this.limitClause = `LIMIT ${end - start + 1} OFFSET ${start}`;
		return this;
	}
	single() {
		this.wantSingle = true;
		return this;
	}
	maybeSingle() {
		this.wantMaybeSingle = true;
		return this;
	}
	then(onfulfilled, onrejected) {
		return this.run().then(onfulfilled, onrejected);
	}
	async run() {
		const where = this.filters.length ? `WHERE ${this.filters.join(" AND ")}` : "";
		const order = this.orders.length ? `ORDER BY ${this.orders.join(", ")}` : "";
		const statement = this.mode === "select" ? `SELECT ${this.columns} FROM ${this.source} ${where} ${order} ${this.limitClause}`.trim() : `UPDATE ${this.source} SET ${this.sets.join(", ")} ${where}`.trim();
		try {
			const rows = await as(this.owner, (tx) => tx.unsafe(statement, this.params));
			if (this.mode === "update") return {
				data: null,
				error: null
			};
			if (this.wantSingle) {
				if (rows.length !== 1) return {
					data: null,
					error: /* @__PURE__ */ new Error(rows.length === 0 ? "no rows returned" : "more than one row returned")
				};
				return {
					data: rows[0],
					error: null
				};
			}
			if (this.wantMaybeSingle) return {
				data: rows[0] ?? null,
				error: null
			};
			return {
				data: rows,
				error: null
			};
		} catch (failure) {
			return {
				data: null,
				error: failure instanceof Error ? failure : new Error(String(failure))
			};
		}
	}
};
async function invoke(owner, schema, name, args) {
	if (!IDENT.test(name)) return {
		data: null,
		error: /* @__PURE__ */ new Error(`Invalid function: ${name}`)
	};
	const parts = [];
	const params = [];
	let index = 0;
	for (const [key, value] of Object.entries(args)) {
		if (value === void 0) continue;
		if (!IDENT.test(key)) return {
			data: null,
			error: /* @__PURE__ */ new Error(`Invalid argument: ${key}`)
		};
		parts.push(`"${key}" => $${++index}`);
		params.push(bindValue(value));
	}
	const statement = `SELECT ${schema}.${name}(${parts.join(", ")})`;
	try {
		const row = (owner ? await as(owner, (tx) => tx.unsafe(statement, params)) : await db().unsafe(statement, params))[0];
		let data = null;
		if (row) {
			const key = Object.keys(row)[0];
			if (key !== void 0) data = row[key];
		}
		return {
			data,
			error: null
		};
	} catch (failure) {
		return {
			data: null,
			error: failure instanceof Error ? failure : new Error(String(failure))
		};
	}
}
function createDb(owner) {
	return {
		from(source) {
			return new Query(owner, source);
		},
		rpc(name, args = {}) {
			return invoke(owner, "public", name, args);
		}
	};
}
function accessRoutine(name, args) {
	return invoke(null, "auth", name, args);
}
//#endregion
export { accessRoutine, createDb };
