import { createServer } from "node:http";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { HttpError } from "../src/errors";
import { Kernel } from "../src/kernel";
import { Route } from "../src/router";
import type { Middleware } from "../src/types";
import { testConfig } from "./helpers";

describe("Kernel", () => {
  let kernel: Kernel | undefined;

  afterEach(async () => {
    if (kernel !== undefined) {
      await kernel.close();
    }
    kernel = undefined;
  });

  it("refuse de démarrer avec un port invalide", async () => {
    const badConfig = structuredClone(testConfig);
    badConfig.server.port = 70000;
    kernel = new Kernel(badConfig);
    await expect(kernel.listen()).rejects.toThrow("server.port");
  });

  it("démarre puis s'arrête proprement", async () => {
    kernel = new Kernel(testConfig);
    await expect(kernel.listen()).resolves.toBeUndefined();
  });

  it("s'arrête sur SIGTERM", async () => {
    kernel = new Kernel(testConfig);
    await kernel.listen();
    process.emit("SIGTERM");
  });
});

describe("Kernel.handle", () => {
  let server: Server;
  let base: string;
  let kernel: Kernel;
  let order: string[];

  function trace(name: string): Middleware {
    return async (ctx, next) => {
      order.push(`${name} avant`);
      await next();
      order.push(`${name} après`);
    };
  }

  beforeEach(async () => {
    Route.reset();
    order = [];
    kernel = new Kernel(testConfig);
    server = createServer((request, response) => {
      kernel.handle(request, response);
    });
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", resolve);
    });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  it("exécute global, groupes du plus externe au plus interne, puis route", async () => {
    kernel.use(trace("global"));
    Route.group({ middlewares: [trace("externe")] }, () => {
      Route.group({ middlewares: [trace("interne")] }, () => {
        Route.get(
          "/ok/{id}",
          async (ctx) => {
            order.push("handler");
            return { id: ctx.params["id"], version: ctx.version };
          },
          trace("route"),
        );
      });
    });
    Route.load("v1");

    const response = await fetch(`${base}/v1/ok/7`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: "7", version: "v1" });
    expect(order).toEqual([
      "global avant",
      "externe avant",
      "interne avant",
      "route avant",
      "handler",
      "route après",
      "interne après",
      "externe après",
      "global après",
    ]);
  });

  it("rattrape les erreurs et répond 404 et 405", async () => {
    const handler = async () => null;
    const lateError: Middleware = async (ctx, next) => {
      await next();
      throw new Error("boom");
    };
    Route.get("/a", handler);
    Route.get("/late", handler, lateError);
    Route.get("/fail", async () => {
      throw new HttpError(422, "VALIDATION_FAILED", "Corps invalide", {
        email: "obligatoire",
      });
    });
    Route.load("v1");

    const late = await fetch(`${base}/v1/late`);
    expect(late.status).toBe(500);
    expect((await late.json()).error.code).toBe("INTERNAL_ERROR");

    const fail = await fetch(`${base}/v1/fail`);
    expect(fail.status).toBe(422);
    expect((await fail.json()).error.details).toEqual({ email: "obligatoire" });

    const missing = await fetch(`${base}/v1/zzz`);
    expect(missing.status).toBe(404);

    const wrong = await fetch(`${base}/v1/a`, { method: "POST" });
    expect(wrong.status).toBe(405);
    expect(wrong.headers.get("allow")).toBe("GET");
  });
});
