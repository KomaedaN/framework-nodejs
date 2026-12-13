import { HttpError } from "./errors";

export interface Table {
  name: string;
  columns: string[];
}

export interface SQL {
  text: string;
  values: unknown[];
}

const OPERATORS = ["=", "!=", "<", "<=", ">", ">=", "like", "ilike", "in"] as const;
export type Operator = (typeof OPERATORS)[number];
export type Aggregate = "count" | "sum" | "avg" | "min" | "max";

// Les casts évitent que pg renvoie les bigint et numeric sous forme de chaîne
const AGGREGATES: Record<Aggregate, (column: string) => string> = {
  count: (column) => `COUNT(${column})::int`,
  sum: (column) => `SUM(${column})::float8`,
  avg: (column) => `AVG(${column})::float8`,
  min: (column) => `MIN(${column})`,
  max: (column) => `MAX(${column})`,
};

interface Condition {
  column: string;
  operator: Operator;
  value: unknown;
}

interface Join {
  type: "JOIN" | "LEFT JOIN";
  table: Table;
  left: string;
  right: string;
}

function invalid(message: string) {
  return new HttpError(400, "INVALID_QUERY", message);
}

function quote(identifier: string) {
  if (!/^[a-z_][a-z0-9_]*$/i.test(identifier)) {
    throw invalid(`Identifiant refusé : ${identifier}`);
  }
  return `"${identifier}"`;
}

function bind(values: unknown[], value: unknown) {
  values.push(value);
  return `$${values.length}`;
}

export class Query {
  #table: Table;
  #action: "select" | "insert" | "update" | "delete" = "select";
  #data: Record<string, unknown> = {};
  #columns: string[] = [];
  #aggregates: { fn: Aggregate; column: string; alias: string }[] = [];
  #joins: Join[] = [];
  #conditions: Condition[] = [];
  #searches: { columns: string[]; value: string }[] = [];
  #groups: string[] = [];
  #orders: { column: string; direction: string }[] = [];
  #limit: number | undefined;
  #offset: number | undefined;

  constructor(table: Table) {
    this.#table = table;
  }

  // "title", "users.name" ou "users.name as author"
  select(...columns: string[]) {
    this.#columns.push(...columns);
    return this;
  }

  aggregate(fn: Aggregate, column: string, alias: string) {
    this.#aggregates.push({ fn, column, alias });
    return this;
  }

  join(table: Table, left: string, right: string) {
    this.#joins.push({ type: "JOIN", table, left, right });
    return this;
  }

  leftJoin(table: Table, left: string, right: string) {
    this.#joins.push({ type: "LEFT JOIN", table, left, right });
    return this;
  }

  where(column: string, operator: Operator, value: unknown) {
    this.#conditions.push({ column, operator, value });
    return this;
  }

  search(columns: string[], value: string) {
    this.#searches.push({ columns, value });
    return this;
  }

  groupBy(...columns: string[]) {
    this.#groups.push(...columns);
    return this;
  }

  // La colonne et le sens peuvent venir directement de l'URL : ils sont vérifiés
  orderBy(column: string, direction = "asc") {
    this.#orders.push({ column, direction });
    return this;
  }

  limit(limit: number) {
    this.#limit = limit;
    return this;
  }

  offset(offset: number) {
    this.#offset = offset;
    return this;
  }

  insert(data: Record<string, unknown>) {
    this.#action = "insert";
    this.#data = data;
    return this;
  }

  update(data: Record<string, unknown>) {
    this.#action = "update";
    this.#data = data;
    return this;
  }

  delete() {
    this.#action = "delete";
    return this;
  }

  toSQL(): SQL {
    const values: unknown[] = [];
    const builders = {
      select: () => this.#buildSelect(values),
      insert: () => this.#buildInsert(values),
      update: () => this.#buildUpdate(values),
      delete: () => this.#buildDelete(values),
    };
    return { text: builders[this.#action](), values };
  }

  #column(reference: string) {
    const parts = reference.split(".");
    const name = String(parts.pop());
    const tableName = parts.join(".") || this.#table.name;
    const tables = [this.#table, ...this.#joins.map((join) => join.table)];
    const table = tables.find((table) => table.name === tableName);
    if (table === undefined || !table.columns.includes(name)) {
      throw invalid(`Colonne refusée : ${reference}`);
    }
    return `${quote(table.name)}.${quote(name)}`;
  }

  #selection() {
    const columns = this.#columns.map((column) => {
      const [reference, alias] = column.split(" as ");
      const sql = this.#column(String(reference));
      return alias === undefined ? sql : `${sql} AS ${quote(alias)}`;
    });
    const aggregates = this.#aggregates.map(
      ({ fn, column, alias }) =>
        `${AGGREGATES[fn](this.#column(column))} AS ${quote(alias)}`,
    );
    const selection = [...columns, ...aggregates];
    return selection.length > 0
      ? selection.join(", ")
      : `${quote(this.#table.name)}.*`;
  }

  #where(values: unknown[]) {
    const conditions = this.#conditions.map(({ column, operator, value }) => {
      const sql = this.#column(column);
      if (!OPERATORS.includes(operator) || value === undefined) {
        throw invalid(`Condition refusée sur ${column}`);
      }
      if (value === null) {
        if (operator !== "=" && operator !== "!=") {
          throw invalid(`Condition refusée sur ${column}`);
        }
        return `${sql} IS ${operator === "=" ? "" : "NOT "}NULL`;
      }
      if (operator === "in") {
        return `${sql} = ANY(${bind(values, value)})`;
      }
      return `${sql} ${operator.toUpperCase()} ${bind(values, value)}`;
    });
    const searches = this.#searches.map(({ columns, value }) => {
      const param = bind(values, `%${value}%`);
      const parts = columns.map((column) => `${this.#column(column)} ILIKE ${param}`);
      return `(${parts.join(" OR ")})`;
    });
    const all = [...conditions, ...searches];
    return all.length > 0 ? ` WHERE ${all.join(" AND ")}` : "";
  }

  #order({ column, direction }: { column: string; direction: string }) {
    const way = direction.toUpperCase();
    if (way !== "ASC" && way !== "DESC") {
      throw invalid(`Sens de tri refusé : ${direction}`);
    }
    const isAlias = this.#aggregates.some(({ alias }) => alias === column);
    return `${isAlias ? quote(column) : this.#column(column)} ${way}`;
  }

  #page(keyword: string, value: number | undefined, values: unknown[]) {
    if (value === undefined) {
      return "";
    }
    if (!Number.isSafeInteger(value) || value < 0) {
      throw invalid(`${keyword} doit être un entier positif`);
    }
    return ` ${keyword} ${bind(values, value)}`;
  }

  #buildSelect(values: unknown[]) {
    let text = `SELECT ${this.#selection()} FROM ${quote(this.#table.name)}`;
    for (const { type, table, left, right } of this.#joins) {
      text += ` ${type} ${quote(table.name)} ON ${this.#column(left)} = ${this.#column(right)}`;
    }
    text += this.#where(values);
    if (this.#groups.length > 0) {
      const groups = this.#groups.map((column) => this.#column(column));
      text += ` GROUP BY ${groups.join(", ")}`;
    }
    if (this.#orders.length > 0) {
      const orders = this.#orders.map((order) => this.#order(order));
      text += ` ORDER BY ${orders.join(", ")}`;
    }
    text += this.#page("LIMIT", this.#limit, values);
    text += this.#page("OFFSET", this.#offset, values);
    return text;
  }

  // Les valeurs undefined sont ignorées, pratique pour un PATCH partiel
  #entries() {
    const entries = Object.entries(this.#data).filter(
      ([, value]) => value !== undefined,
    );
    if (entries.length === 0) {
      throw invalid("Aucune donnée à écrire");
    }
    return entries.map(([column, value]) => {
      if (!this.#table.columns.includes(column)) {
        throw invalid(`Colonne refusée : ${column}`);
      }
      return { column: quote(column), value };
    });
  }

  #buildInsert(values: unknown[]) {
    const entries = this.#entries();
    const columns = entries.map(({ column }) => column).join(", ");
    const params = entries.map(({ value }) => bind(values, value)).join(", ");
    return `INSERT INTO ${quote(this.#table.name)} (${columns}) VALUES (${params}) RETURNING *`;
  }

  #buildUpdate(values: unknown[]) {
    const sets = this.#entries()
      .map(({ column, value }) => `${column} = ${bind(values, value)}`)
      .join(", ");
    return `UPDATE ${quote(this.#table.name)} SET ${sets}${this.#requiredWhere(values)} RETURNING *`;
  }

  #buildDelete(values: unknown[]) {
    return `DELETE FROM ${quote(this.#table.name)}${this.#requiredWhere(values)} RETURNING *`;
  }

  // Garde-fou : jamais d'update ni de delete sur toute la table
  #requiredWhere(values: unknown[]) {
    if (this.#conditions.length === 0) {
      throw new Error("update et delete exigent au moins un where");
    }
    return this.#where(values);
  }
}

export function from(table: Table) {
  return new Query(table);
}
