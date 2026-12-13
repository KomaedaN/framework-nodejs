import { createServer } from "node:http";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Kernel } from "../src/kernel";
import { metrics, readMetrics, resetMetrics } from "../src/metrics";
import { compression, rateLimit } from "../src/middlewares";
import { Route } from "../src/router";
import { testConfig } from "./helpers";

describe("metrics", () => {
  let server: Server;
  let base: string;

  beforeEach(async () => {
    Route.reset();
    resetMetrics();
    const config = structuredClone(testConfig);
    config.rateLimit.max = 2;
    const kernel = new Kernel(config);
    kernel.use(metrics());
    kernel.use(rateLimit(config));
    kernel.use(compression());
    Route.get("/big", async () => "a".repeat(5000));
    Route.get("/void", async () => undefined);
    Route.load("v1");
    server = createServer(kernel.handle);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
  });

  afterEach(() => {
    server.close();
  });

  it("montre l'effet de la compression et du rate limit", async () => {
    await (await fetch(`${base}/big`)).text();
    const empty = await fetch(`${base}/void`);
    expect(empty.status).toBe(200);
    await empty.text();
    await (await fetch(`${base}/big`)).text();
    await vi.waitFor(() => expect(readMetrics().requests).toBe(3));
    const result = readMetrics();
    expect(result.rateLimited).toBe(1);
    expect(result.compressed).toBe(1);
    expect(result.savedBytes).toBeGreaterThan(4000);
  });
});
