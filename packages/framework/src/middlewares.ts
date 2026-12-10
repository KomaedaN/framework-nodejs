import type { IncomingMessage } from "node:http";
import type { Config } from "./config";
import { HttpError } from "./errors";
import type { Middleware } from "./types";

function readBody(request: IncomingMessage, limit: number) {
  return new Promise<string>((resolve, reject) => {
    let text = "";
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      text += chunk;
      if (text.length > limit) {
        text = "";
        reject(
          new HttpError(413, "PAYLOAD_TOO_LARGE", "Corps trop volumineux"),
        );
      }
    });
    request.on("end", () => {
      resolve(text);
    });
    request.on("error", reject);
  });
}

export function bodyParser(config: Config): Middleware {
  return async (ctx, next) => {
    const method = String(ctx.req.method);
    if (method === "POST" || method === "PUT" || method === "PATCH") {
      const text = await readBody(ctx.req, config.upload.maxSize);
      if (text !== "") {
        try {
          ctx.body = JSON.parse(text);
        } catch {
          throw new HttpError(400, "INVALID_JSON", "Corps JSON invalide");
        }
      }
    }
    await next();
  };
}

export function cors(config: Config): Middleware {
  return async (ctx, next) => {
    const origin = ctx.req.headers.origin;
    if (config.cors.enabled && origin !== undefined) {
      if (!config.cors.origins.includes(origin)) {
        throw new HttpError(403, "CORS_FORBIDDEN", "Origine non autorisée");
      }
      ctx.res.setHeader("Access-Control-Allow-Origin", origin);
      if (ctx.req.method === "OPTIONS") {
        ctx.res.setHeader(
          "Access-Control-Allow-Methods",
          "GET, POST, PUT, PATCH, DELETE",
        );
        ctx.res.setHeader(
          "Access-Control-Allow-Headers",
          "Content-Type, Authorization",
        );
        ctx.res.statusCode = 204;
        ctx.res.end();
        return;
      }
    }
    await next();
  };
}

export function securityHeaders(config: Config): Middleware {
  return async (ctx, next) => {
    const names = Object.keys(config.securityHeaders);
    for (let i = 0; i < names.length; i++) {
      const name = String(names[i]);
      ctx.res.setHeader(name, String(config.securityHeaders[name]));
    }
    await next();
  };
}
