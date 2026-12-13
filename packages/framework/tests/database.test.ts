import { describe, expect, it, vi } from "vitest";
import { Database } from "../src/database";
import type { Pool } from "../src/database";
import { from } from "../src/query";
import { date, nullable, object, string, validate } from "../src/validation";
import { testConfig } from "./helpers";

const users = { name: "users", columns: ["id"] };
const row = object({ id: string() });

function fake(rows: unknown[] = [{ id: "1" }]) {
  const client = {
    query: vi.fn(async (_text: string) => ({ rows })),
    release: vi.fn(),
  };
  const pool = {
    query: vi.fn(async (_text: string) => ({ rows })),
    connect: async () => client,
    end: vi.fn(async () => {}),
  } satisfies Pool;
  const queries = () => client.query.mock.calls.map(([text]) => text);
  return { client, pool, queries, db: new Database(testConfig, pool) };
}

describe("Database", () => {
  it("renvoie des lignes vérifiées", async () => {
    const { db } = fake();
    await expect(db.run(from(users), row)).resolves.toEqual([{ id: "1" }]);
  });

  it("refuse une ligne qui ne correspond pas", async () => {
    const { db } = fake([{ id: 1 }]);
    await expect(db.run(from(users), row)).rejects.toThrow(
      "Résultat SQL inattendu : id",
    );
  });

  it("valide les dates et les null", () => {
    const shape = object({ at: date(), deleted: nullable(date()) });
    const value = { at: new Date(), deleted: null };
    expect(validate(shape, value)).toEqual(value);
    expect(() => validate(shape, { at: "x", deleted: "y" })).toThrow();
  });

  it("valide une transaction avec COMMIT", async () => {
    const { db, client, queries } = fake();
    const result = await db.transaction((tx) => tx.run(from(users), row));
    expect(result).toEqual([{ id: "1" }]);
    expect(queries()).toEqual([
      "BEGIN",
      'SELECT "users".* FROM "users"',
      "COMMIT",
    ]);
    expect(client.release).toHaveBeenCalledWith(undefined);
  });

  it("annule avec ROLLBACK en cas d'erreur", async () => {
    const { db, client, queries } = fake();
    const failure = db.transaction(async () => {
      throw new Error("boum");
    });
    await expect(failure).rejects.toThrow("boum");
    expect(queries()).toEqual(["BEGIN", "ROLLBACK"]);
    expect(client.release).toHaveBeenCalledWith(undefined);
  });

  it("retire du pool un client dont le ROLLBACK échoue", async () => {
    const { db, client } = fake();
    const broken = new Error("connexion perdue");
    client.query.mockImplementation(async (text) => {
      if (text === "ROLLBACK") throw broken;
      return { rows: [] };
    });
    const failure = db.transaction(async () => {
      throw new Error("boum");
    });
    await expect(failure).rejects.toThrow("boum");
    expect(client.release).toHaveBeenCalledWith(broken);
  });

  it("indique si la base répond", async () => {
    const { db, pool } = fake();
    await expect(db.ping()).resolves.toBe(true);
    pool.query.mockRejectedValueOnce(new Error("hors ligne"));
    await expect(db.ping()).resolves.toBe(false);
  });

  it("ferme le pool", async () => {
    const { db, pool } = fake();
    await db.close();
    expect(pool.end).toHaveBeenCalled();
  });

  it("crée un vrai pool et survit à une connexion perdue", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const pg = (await import("pg")).default;
    const on = vi.spyOn(pg.Pool.prototype, "on");
    const db = new Database(testConfig);
    const [, listener] = on.mock.calls.at(-1) as [string, (e: Error) => void];
    listener(new Error("coupure"));
    expect(log).toHaveBeenCalledWith("Pool : coupure");
    await db.close();
  });
});
