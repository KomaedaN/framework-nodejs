import { describe, expect, it } from "vitest";
import { HttpError } from "../src/errors";
import {
  array,
  boolean,
  number,
  object,
  oneOf,
  optional,
  string,
  validate,
} from "../src/validation";

const schema = object({
  email: string(3, 50, /@/),
  name: string(2, 10),
  age: number(0, 120, true),
  price: optional(number()),
  admin: boolean(),
  visibility: optional(oneOf(["public", "private"]), "private"),
  tags: array(string()),
  address: object({ city: string() }),
});

const valid = {
  email: "a@b.fr",
  name: "Thomas",
  age: 20,
  price: 9.5,
  admin: false,
  tags: ["x"],
  address: { city: "Paris" },
};

function errorsOf(value: unknown) {
  try {
    validate(schema, value);
  } catch (error) {
    if (error instanceof HttpError) {
      return error.details;
    }
  }
  return null;
}

describe("validation", () => {
  it("renvoie l'objet typé, nettoyé et avec les valeurs par défaut", () => {
    const result = validate(schema, { ...valid, role: "admin" });
    expect(result).toEqual({ ...valid, visibility: "private" });
    expect(result.address.city).toBe("Paris");
    const publicJourney = validate(schema, { ...valid, visibility: "public" });
    expect(publicJourney.visibility).toBe("public");
    expect(errorsOf(valid)).toBeNull();
  });

  it("renvoie un 422 avec les erreurs champ par champ", () => {
    expect(
      errorsOf({
        email: "pas-un-mail",
        name: "A",
        age: 2.5,
        price: "cher",
        admin: "oui",
        visibility: "secret",
        tags: [1],
        address: null,
      }),
    ).toEqual({
      email: "chaîne invalide",
      name: "chaîne invalide",
      age: "nombre invalide",
      price: "nombre invalide",
      admin: "booléen attendu",
      visibility: "valeur non autorisée",
      "tags[0]": "chaîne invalide",
      address: "objet attendu",
    });
    expect(
      errorsOf({
        email: 1,
        name: "AAAAAAAAAAAA",
        age: -1,
        admin: true,
        tags: "x",
        address: { city: 1 },
      }),
    ).toEqual({
      email: "chaîne invalide",
      name: "chaîne invalide",
      age: "nombre invalide",
      tags: "tableau attendu",
      "address.city": "chaîne invalide",
    });
    expect(errorsOf({ ...valid, age: 200 })).toEqual({
      age: "nombre invalide",
    });
    expect(errorsOf({ ...valid, email: "a@" + "b".repeat(60) })).toEqual({
      email: "chaîne invalide",
    });
    expect(errorsOf([])).toEqual({ "": "objet attendu" });
  });
});
