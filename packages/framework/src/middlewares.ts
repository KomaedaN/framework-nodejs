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
    if (String(ctx.req.headers["content-type"]).includes("application/json")) {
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
    for (const [name, value] of Object.entries(config.securityHeaders)) {
      ctx.res.setHeader(name, value);
    }
    await next();
  };
}

export function rateLimit(config: Config): Middleware {
  const hits = new Map<string, number>();
  return async (ctx, next) => {
    const ip = String(ctx.req.socket.remoteAddress);
    const count = hits.get(ip) ?? 0;
    if (count >= config.rateLimit.max) {
      ctx.res.setHeader("Retry-After", config.rateLimit.windowMs / 1000);
      throw new HttpError(429, "TOO_MANY_REQUESTS", "Trop de requêtes");
    }
    hits.set(ip, count + 1);
    setTimeout(() => {
      const left = Number(hits.get(ip)) - 1;
      if (left === 0) {
        hits.delete(ip);
      } else {
        hits.set(ip, left);
      }
    }, config.rateLimit.windowMs).unref();
    await next();
  };
}

export function logger(): Middleware {
  return async (ctx, next) => {
    const start = Date.now();
    ctx.res.on("finish", () => {
      const time = Date.now() - start;
      console.log(
        `${ctx.req.socket.remoteAddress} ${ctx.req.method} ${ctx.req.url} ${ctx.res.statusCode} ${ctx.name} ${time}ms ${ctx.req.headers["user-agent"]}`,
      );
    });
    await next();
  };
}

export function compression(): Middleware {
  return async (ctx, next) => {
    ctx.res.setHeader("Vary", "Accept-Encoding");
    if (String(ctx.req.headers["accept-encoding"]).includes("gzip")) {
      ctx.res.setHeader("Content-Encoding", "gzip");
    }
    await next();
  };
}
