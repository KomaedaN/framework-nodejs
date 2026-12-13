import { HttpError, url } from "@koma/framework";
import type { Context } from "@koma/framework";

export function me(ctx: Context) {
  if (ctx.user === undefined) {
    throw new HttpError(401, "UNAUTHORIZED", "Jeton absent, expiré ou invalide");
  }
  return ctx.user.id;
}

export function idParam(ctx: Context, key: string) {
  const value = String(ctx.params[key]);
  if (!/^[0-9a-f-]{36}$/.test(value)) {
    throw new HttpError(404, "NOT_FOUND", "Ressource introuvable");
  }
  return value;
}

export function page(ctx: Context) {
  const limit = Math.floor(Number(ctx.query.get("limit"))) || 20;
  const offset = Math.floor(Number(ctx.query.get("offset"))) || 0;
  return { limit: Math.min(Math.max(limit, 1), 50), offset: Math.max(offset, 0) };
}

export function fileUrl(name: string | null) {
  return name === null ? null : url("files.show", { name });
}
