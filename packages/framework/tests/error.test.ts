import { afterEach, describe, expect, it, vi } from "vitest";
import { HttpError, normalizeError } from "../src/errors";

describe("HttpError", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("garde le statut et les détails, null par défaut", () => {
    const error = new HttpError(422, "VALIDATION_FAILED", "Corps invalide", {
      email: "obligatoire",
    });
    expect(error.status).toBe(422);
    expect(error.details).toEqual({ email: "obligatoire" });
    expect(new HttpError(404, "NOT_FOUND", "Introuvable").details).toBeNull();
  });

  it("normalizeError garde HttpError et masque le reste en production", () => {
    const error = new HttpError(404, "NOT_FOUND", "Introuvable");
    expect(normalizeError(error)).toBe(error);
    expect(normalizeError(new Error("boom")).message).toBe("boom");
    expect(normalizeError("texte").message).toBe("Erreur interne");
    vi.stubEnv("NODE_ENV", "production");
    const hidden = normalizeError(new Error("password authentication failed"));
    expect(hidden.status).toBe(500);
    expect(hidden.code).toBe("INTERNAL_ERROR");
    expect(hidden.message).toBe("Erreur interne");
  });
});
