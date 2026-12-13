import { describe, expect, it } from "vitest";
import { from } from "../src/query";
import type { Operator, Table } from "../src/query";

const journeys: Table = {
  name: "journeys",
  columns: ["id", "user_id", "title", "visibility", "cover"],
};
const users: Table = { name: "users", columns: ["id", "name"] };
const comments: Table = { name: "comments", columns: ["id", "journey_id"] };

describe("Query : lecture", () => {
  it("sélectionne toute la table par défaut", () => {
    expect(from(journeys).toSQL()).toEqual({
      text: 'SELECT "journeys".* FROM "journeys"',
      values: [],
    });
  });

  it("combine jointures, conditions, tri et pagination", () => {
    const query = from(journeys)
      .select("id", "users.name as author")
      .aggregate("count", "comments.id", "total")
      .join(users, "user_id", "users.id")
      .leftJoin(comments, "comments.journey_id", "id")
      .where("visibility", "=", "public")
      .where("title", "ilike", "%japon%")
      .where("id", "in", ["a", "b"])
      .groupBy("id", "users.name")
      .orderBy("total", "desc")
      .orderBy("title")
      .limit(10)
      .offset(20);
    expect(query.toSQL()).toEqual({
      text:
        'SELECT "journeys"."id", "users"."name" AS "author", COUNT("comments"."id")::int AS "total"' +
        ' FROM "journeys"' +
        ' JOIN "users" ON "journeys"."user_id" = "users"."id"' +
        ' LEFT JOIN "comments" ON "comments"."journey_id" = "journeys"."id"' +
        ' WHERE "journeys"."visibility" = $1 AND "journeys"."title" ILIKE $2 AND "journeys"."id" = ANY($3)' +
        ' GROUP BY "journeys"."id", "users"."name"' +
        ' ORDER BY "total" DESC, "journeys"."title" ASC' +
        " LIMIT $4 OFFSET $5",
      values: ["public", "%japon%", ["a", "b"], 10, 20],
    });
  });

  it("propose les autres agrégations", () => {
    const { text } = from(journeys)
      .aggregate("sum", "id", "a")
      .aggregate("avg", "id", "b")
      .aggregate("min", "id", "c")
      .aggregate("max", "id", "d")
      .toSQL();
    expect(text).toContain('SUM("journeys"."id")::float8 AS "a"');
    expect(text).toContain('AVG("journeys"."id")::float8 AS "b"');
    expect(text).toContain('MIN("journeys"."id") AS "c"');
    expect(text).toContain('MAX("journeys"."id") AS "d"');
  });

  it("cherche dans plusieurs colonnes", () => {
    expect(from(journeys).search(["title", "visibility"], "japon").toSQL()).toEqual({
      text: 'SELECT "journeys".* FROM "journeys" WHERE ("journeys"."title" ILIKE $1 OR "journeys"."visibility" ILIKE $1)',
      values: ["%japon%"],
    });
  });

  it("traduit null en IS NULL et IS NOT NULL", () => {
    const { text, values } = from(journeys)
      .where("cover", "=", null)
      .where("title", "!=", null)
      .toSQL();
    expect(text).toContain(
      '"journeys"."cover" IS NULL AND "journeys"."title" IS NOT NULL',
    );
    expect(values).toEqual([]);
  });

  it.each([
    ["colonne inconnue", from(journeys).select("password")],
    ["table non jointe", from(journeys).select("users.name")],
    ["injection dans le tri", from(journeys).orderBy("title; DROP TABLE users")],
    ["sens de tri inconnu", from(journeys).orderBy("title", "up")],
    ["alias dangereux", from(journeys).select('title as a"b')],
    ["opérateur inconnu", from(journeys).where("id", "or 1=1" as Operator, 1)],
    ["valeur absente", from(journeys).where("id", "=", undefined)],
    ["comparaison avec null", from(journeys).where("id", ">", null)],
    ["limit négative", from(journeys).limit(-1)],
    ["offset non entier", from(journeys).offset(Number("abc"))],
  ])("refuse : %s", (_, query) => {
    expect(() => query.toSQL()).toThrow(
      expect.objectContaining({ status: 400, code: "INVALID_QUERY" }),
    );
  });
});

describe("Query : écriture", () => {
  it("insère en ignorant les valeurs undefined", () => {
    const query = from(journeys).insert({ title: "Japon", cover: undefined });
    expect(query.toSQL()).toEqual({
      text: 'INSERT INTO "journeys" ("title") VALUES ($1) RETURNING *',
      values: ["Japon"],
    });
  });

  it("met à jour avec des paramètres numérotés à la suite", () => {
    const query = from(journeys)
      .update({ title: "Japon", cover: null })
      .where("id", "=", "1");
    expect(query.toSQL()).toEqual({
      text: 'UPDATE "journeys" SET "title" = $1, "cover" = $2 WHERE "journeys"."id" = $3 RETURNING *',
      values: ["Japon", null, "1"],
    });
  });

  it("supprime", () => {
    expect(from(journeys).delete().where("id", "=", "1").toSQL()).toEqual({
      text: 'DELETE FROM "journeys" WHERE "journeys"."id" = $1 RETURNING *',
      values: ["1"],
    });
  });

  it("refuse une colonne inconnue ou des données vides", () => {
    expect(() => from(journeys).insert({ admin: true }).toSQL()).toThrow(
      "Colonne refusée",
    );
    expect(() => from(journeys).insert({}).toSQL()).toThrow("Aucune donnée");
  });

  it("refuse update et delete sans where", () => {
    expect(() => from(journeys).delete().toSQL()).toThrow("where");
    expect(() => from(journeys).update({ title: "a" }).toSQL()).toThrow("where");
  });
});
