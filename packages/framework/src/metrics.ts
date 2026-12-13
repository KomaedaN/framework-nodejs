import type { Middleware } from "./types";

const counters = {
  requests: 0,
  rateLimited: 0,
  compressed: 0,
  rawBytes: 0,
  sentBytes: 0,
  totalTime: 0,
};

export function recordBody(raw: number, sent: number) {
  counters.rawBytes += raw;
  counters.sentBytes += sent;
  if (sent < raw) {
    counters.compressed += 1;
  }
}

export function readMetrics() {
  return {
    ...counters,
    savedBytes: counters.rawBytes - counters.sentBytes,
    averageTime: Math.round(counters.totalTime / Math.max(counters.requests, 1)),
    uptime: Math.round(process.uptime()),
  };
}

export function resetMetrics() {
  for (const key of Object.keys(counters) as (keyof typeof counters)[]) {
    counters[key] = 0;
  }
}

// À placer avant rateLimit, sinon les requêtes refusées ne sont pas comptées
export function metrics(): Middleware {
  return async (ctx, next) => {
    const start = Date.now();
    ctx.res.on("finish", () => {
      counters.requests += 1;
      counters.totalTime += Date.now() - start;
      if (ctx.res.statusCode === 429) {
        counters.rateLimited += 1;
      }
    });
    await next();
  };
}
