import { describe, expect, it } from "vitest";
import { HttpError } from "../src/errors";

describe("HttpError", () => {
  it("garde le statut, le code, le message et les détails", () => {
    const error = new HttpError(422, "VALIDATION_FAILED", "Corps invalide", {
      email: "obligatoire",
    });
    expect(error).toBeInstanceOf(Error);
    expect(error.status).toBe(422);
    expect(error.code).toBe("VALIDATION_FAILED");
    expect(error.message).toBe("Corps invalide");
    expect(error.details).toEqual({ email: "obligatoire" });
  });

  it("met les détails à null par défaut", () => {
    const error = new HttpError(404, "NOT_FOUND", "Introuvable");
    expect(error.details).toBeNull();
  });
});
