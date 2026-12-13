import {
  HttpError,
  checkPassword,
  createToken,
  from,
  hashPassword,
  nullable,
  object,
  saveFile,
  string,
  validate,
} from "@koma/framework";
import type { Context } from "@koma/framework";
import { config } from "./config";
import { database } from "./database";
import { fileUrl, me, page } from "./helpers";
import { users } from "./tables";

const userRow = object({
  id: string(),
  name: string(),
  role: string(),
  avatar: nullable(string()),
});

type UserRow = ReturnType<typeof userRow>;

function format(user: UserRow | undefined) {
  if (user === undefined) {
    throw new HttpError(404, "NOT_FOUND", "Compte introuvable");
  }
  return { ...user, avatar: fileUrl(user.avatar) };
}

export async function register(ctx: Context) {
  const body = validate(
    object({
      email: string(3, 255, /^[^@\s]+@[^@\s]+$/),
      password: string(8, 100),
      name: string(1, 50),
    }),
    ctx.body,
  );
  const found = await database.run(
    from(users).select("id").where("email", "=", body.email),
    object({ id: string() }),
  );
  if (found.length > 0) {
    throw new HttpError(409, "REGISTRATION_FAILED", "Inscription impossible avec ces informations");
  }
  const [user] = await database.run(
    from(users).insert({
      email: body.email,
      password_hash: await hashPassword(config, body.password),
      name: body.name,
    }),
    userRow,
  );
  return format(user);
}

export async function login(ctx: Context) {
  const body = validate(object({ email: string(), password: string() }), ctx.body);
  const [user] = await database.run(
    from(users).select("id", "role", "password_hash").where("email", "=", body.email),
    object({ id: string(), role: string(), password_hash: string() }),
  );
  if (user === undefined || !(await checkPassword(body.password, user.password_hash))) {
    throw new HttpError(401, "INVALID_CREDENTIALS", "Courriel ou mot de passe incorrect");
  }
  return { token: createToken(config, { id: user.id, role: user.role }) };
}

export async function profile(ctx: Context) {
  const [user] = await database.run(
    from(users).select("id", "name", "role", "avatar").where("id", "=", me(ctx)),
    userRow,
  );
  return format(user);
}

export async function updateProfile(ctx: Context) {
  const body = validate(object({ name: string(1, 50) }), ctx.body);
  const [user] = await database.run(
    from(users).update({ name: body.name, updated_at: new Date() }).where("id", "=", me(ctx)),
    userRow,
  );
  return format(user);
}

export async function uploadAvatar(ctx: Context) {
  const avatar = await saveFile(config, ctx);
  const [user] = await database.run(
    from(users).update({ avatar, updated_at: new Date() }).where("id", "=", me(ctx)),
    userRow,
  );
  return format(user);
}

export async function listUsers(ctx: Context) {
  const { limit, offset } = page(ctx);
  const rows = await database.run(
    from(users).select("id", "name", "role", "avatar").orderBy("created_at").limit(limit).offset(offset),
    userRow,
  );
  return { data: rows.map(format), limit, offset };
}
