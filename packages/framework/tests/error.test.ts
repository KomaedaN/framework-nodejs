import { describe, expect, it } from "vitest";
import { HttpError } from "../src/errors";

describe("HttpError", () => {
  it("garde le statut et les détails, null par défaut", () => {
    const error = new HttpError(422, "VALIDATION_FAILED", "Corps invalide", {
      email: "obligatoire",
    });
    expect(error.status).toBe(422);
    expect(error.details).toEqual({ email: "obligatoire" });
    expect(new HttpError(404, "NOT_FOUND", "Introuvable").details).toBeNull();
  });
});
