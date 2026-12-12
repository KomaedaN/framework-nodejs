import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { Config } from "./config";
import { HttpError } from "./errors";
import type { Middleware, User } from "./types";

export function hashPassword(config: Config, password: string) {
  return bcrypt.hash(password, config.bcrypt.cost);
}

export function checkPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export function createToken(config: Config, user: User) {
  return jwt.sign({ id: user.id, role: user.role }, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });
}

export function auth(config: Config): Middleware {
  return async (ctx, next) => {
    const token = String(ctx.req.headers.authorization).replace("Bearer ", "");
    try {
      const payload = jwt.verify(token, config.jwt.secret);
      if (typeof payload === "string") {
        throw new Error("Jeton invalide");
      }
      ctx.user = { id: String(payload["id"]), role: String(payload["role"]) };
    } catch {
      throw new HttpError(
        401,
        "UNAUTHORIZED",
        "Jeton absent, expiré ou invalide",
      );
    }
    await next();
  };
}

export function role(...roles: string[]): Middleware {
  return async (ctx, next) => {
    if (ctx.user === undefined || !roles.includes(ctx.user.role)) {
      throw new HttpError(403, "FORBIDDEN", "Accès refusé");
    }
    await next();
  };
}
