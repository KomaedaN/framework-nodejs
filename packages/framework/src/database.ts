import pg from "pg";
import type { Config } from "./config";
import type { Query } from "./query";
import type { Validator } from "./validation";

export interface Client {
  query(text: string, values?: unknown[]): Promise<{ rows: unknown[] }>;
  release(error?: Error): void;
}

export interface Pool {
  query(text: string, values?: unknown[]): Promise<{ rows: unknown[] }>;
  connect(): Promise<Client>;
  end(): Promise<void>;
}

export interface Session {
  run<T>(query: Query, row: Validator<T>): Promise<T[]>;
}

function createPool(config: Config): Pool {
  const pool = new pg.Pool({ connectionString: config.database.url });
  // Sans écouteur, la perte d'une connexion inactive arrête le processus
  pool.on("error", (error) => console.error(`Pool : ${error.message}`));
  return pool;
}

// Une ligne inattendue est une erreur du serveur (500), pas du client (422)
function parseRows<T>(row: Validator<T>, rows: unknown[]) {
  return rows.map((value) => {
    const errors: Record<string, string> = {};
    const result = row(value, "", errors);
    const fields = Object.keys(errors);
    if (fields.length > 0) {
      throw new Error(`Résultat SQL inattendu : ${fields.join(", ")}`);
    }
    return result;
  });
}

async function execute<T>(
  client: Pick<Client, "query">,
  query: Query,
  row: Validator<T>,
) {
  const { text, values } = query.toSQL();
  const { rows } = await client.query(text, values);
  return parseRows(row, rows);
}

export class Database implements Session {
  #pool: Pool;

  constructor(config: Config, pool: Pool = createPool(config)) {
    this.#pool = pool;
  }

  run<T>(query: Query, row: Validator<T>) {
    return execute(this.#pool, query, row);
  }

  async ping() {
    try {
      await this.#pool.query("SELECT 1");
      return true;
    } catch {
      return false;
    }
  }

  async transaction<T>(callback: (session: Session) => Promise<T>) {
    const client = await this.#pool.connect();
    let broken: Error | undefined;
    try {
      await client.query("BEGIN");
      const result = await callback({
        run: (query, row) => execute(client, query, row),
      });
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch((rollbackError: Error) => {
        // Le client est inutilisable : release(error) le retire du pool
        broken = rollbackError;
      });
      throw error;
    } finally {
      client.release(broken);
    }
  }

  close() {
    return this.#pool.end();
  }
}
