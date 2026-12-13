import { randomUUID } from "node:crypto";
import { createReadStream, createWriteStream, existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { extname, relative, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import type { Config } from "./config";
import { HttpError } from "./errors";
import type { Context } from "./types";

export async function saveFile(config: Config, ctx: Context) {
  const type = String(ctx.req.headers["content-type"]);
  const size = Number(ctx.req.headers["content-length"]);
  if (!config.upload.allowedTypes.includes(type)) {
    throw new HttpError(415, "UNSUPPORTED_TYPE", "Type de fichier refusé");
  }
  if (!(size <= config.upload.maxSize)) {
    throw new HttpError(413, "PAYLOAD_TOO_LARGE", "Fichier trop volumineux");
  }
  const name = `${randomUUID()}.${type.split("/")[1]}`;
  await mkdir(config.upload.directory, { recursive: true });
  await pipeline(
    ctx.req,
    createWriteStream(resolve(config.upload.directory, name)),
  );
  return name;
}

export async function sendFile(config: Config, ctx: Context, name: string) {
  const root = resolve(config.upload.directory);
  const file = resolve(root, name);
  const path = relative(root, file);
  if (path === "" || path.startsWith("..") || !existsSync(file)) {
    throw new HttpError(404, "NOT_FOUND", "Fichier introuvable");
  }
  const extension = extname(file).slice(1);
  const type = config.upload.allowedTypes.find((type) =>
    type.endsWith(extension),
  );
  ctx.res.removeHeader("Content-Encoding");
  ctx.res.setHeader("Content-Type", String(type));
  await pipeline(createReadStream(file), ctx.res);
}
