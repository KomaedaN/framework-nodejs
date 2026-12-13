import jwt from "jsonwebtoken";
import { describe, expect, it } from "vitest";
import {
  auth,
  checkPassword,
  createToken,
  hashPassword,
  role,
} from "../src/auth";
import type { Context } from "../src/types";
import { testConfig } from "./helpers";

function fakeCtx(authorization?: string) {
  return { req: { headers: { authorization } } } as unknown as Context;
}

const next = async () => {};

describe("auth", () => {
  it("hache le mot de passe avec un sel et le vérifie", async () => {
    const hash = await hashPassword(testConfig, "secret123");
    expect(hash).not.toBe("secret123");
    expect(await hashPassword(testConfig, "secret123")).not.toBe(hash);
    expect(await checkPassword("secret123", hash)).toBe(true);
    expect(await checkPassword("mauvais", hash)).toBe(false);
  });

  it("accepte un jeton valide et remplit ctx.user", async () => {
    const token = createToken(testConfig, { id: "42", role: "admin" });
    const ctx = fakeCtx(`Bearer ${token}`);
    await auth(testConfig)(ctx, next);
    expect(ctx.user).toEqual({ id: "42", role: "admin" });
  });

  it("répond 401 si le jeton est absent, faux, expiré ou mal formé", async () => {
    const secret = testConfig.jwt.secret;
    const expired = jwt.sign({ id: "1", role: "user", exp: 1 }, secret);
    const wrong = jwt.sign({ id: "1", role: "user" }, "autre-secret");
    const text = jwt.sign("texte", secret);
    for (const header of [
      undefined,
      "Bearer abc",
      `Bearer ${expired}`,
      `Bearer ${wrong}`,
      `Bearer ${text}`,
    ]) {
      await expect(
        auth(testConfig)(fakeCtx(header), next),
      ).rejects.toMatchObject({
        status: 401,
      });
    }
  });

  it("ne transforme pas en 401 une erreur levée après le middleware", async () => {
    const token = createToken(testConfig, { id: "1", role: "user" });
    const failing = async () => {
      throw new Error("boom");
    };
    await expect(
      auth(testConfig)(fakeCtx(`Bearer ${token}`), failing),
    ).rejects.toThrow("boom");
  });

  it("répond 403 si le rôle ne suffit pas", async () => {
    const admin = fakeCtx();
    admin.user = { id: "1", role: "admin" };
    await expect(role("admin")(admin, next)).resolves.toBeUndefined();

    const user = fakeCtx();
    user.user = { id: "2", role: "user" };
    await expect(role("admin")(user, next)).rejects.toMatchObject({
      status: 403,
    });
    await expect(role("admin")(fakeCtx(), next)).rejects.toMatchObject({
      status: 403,
    });
  });
});
