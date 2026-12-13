import { createServer } from "node:http";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Kernel } from "../src/kernel";
import { compression, logger, rateLimit } from "../src/middlewares";
import { Route } from "../src/router";
import { testConfig } from "./helpers";

describe("middlewares obligatoires", () => {
  let server: Server;
  let base: string;

  beforeEach(async () => {
    Route.reset();
    const config = structuredClone(testConfig);
    config.rateLimit = { max: 3, windowMs: 100 };
    const kernel = new Kernel(config);
    kernel.use(logger());
    kernel.use(rateLimit(config));
    kernel.use(compression());
    Route.get("/petit", async () => "ok").name("petit");
    Route.get("/gros", async () => "a".repeat(2000));
    Route.load("v1");
    server = createServer(kernel.handle);
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", resolve);
    });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
  });

  afterEach(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  it("limite le nombre de requêtes par fenêtre glissante", async () => {
    expect((await fetch(`${base}/petit`)).status).toBe(200);
    expect((await fetch(`${base}/petit`)).status).toBe(200);
    expect((await fetch(`${base}/petit`)).status).toBe(200);
    const blocked = await fetch(`${base}/petit`);
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("0.1");
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect((await fetch(`${base}/petit`)).status).toBe(200);
  });

  it("journalise la requête avec le nom de la route", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await (await fetch(`${base}/petit`)).text();
    expect(log.mock.calls[0]?.[0]).toContain("GET /v1/petit 200 petit");
  });

  it("compresse en gzip au-dessus de 1024 octets seulement", async () => {
    const identity = await fetch(`${base}/gros`, {
      headers: { "Accept-Encoding": "identity" },
    });
    expect(identity.headers.get("vary")).toBe("Accept-Encoding");
    expect(identity.headers.get("content-encoding")).toBeNull();

    const small = await fetch(`${base}/petit`);
    expect(small.headers.get("content-encoding")).toBeNull();

    const big = await fetch(`${base}/gros`);
    expect(big.headers.get("content-encoding")).toBe("gzip");
    expect(await big.json()).toBe("a".repeat(2000));
  });
});
