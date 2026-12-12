import { createServer } from "node:http";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Kernel } from "../src/kernel";
import { bodyParser, cors, securityHeaders } from "../src/middlewares";
import { Route } from "../src/router";
import { testConfig } from "./helpers";

describe("middlewares", () => {
  const origin = "http://localhost:5173";
  let server: Server;
  let base: string;

  beforeEach(async () => {
    Route.reset();
    const config = structuredClone(testConfig);
    config.cors = { enabled: true, origins: [origin] };
    config.securityHeaders = { "X-Content-Type-Options": "nosniff" };
    config.upload.maxSize = 20;
    const kernel = new Kernel(config);
    kernel.use(securityHeaders(config));
    kernel.use(cors(config));
    kernel.use(bodyParser(config));
    Route.post("/echo", async (ctx) => ctx.body);
    Route.get("/ok", async () => "ok");
    Route.load("v1");
    server = createServer((request, response) => {
      kernel.handle(request, response);
    });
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

  it("bodyParser lit le JSON et refuse un corps invalide ou trop gros", async () => {
    const good = await fetch(`${base}/echo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"a":1}',
    });
    expect(await good.json()).toEqual({ a: 1 });

    const empty = await fetch(`${base}/echo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    expect(empty.status).toBe(200);

    const bad = await fetch(`${base}/echo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{",
    });
    expect(bad.status).toBe(400);
    const badData = await bad.json();
    expect(badData.error.code).toBe("INVALID_JSON");

    const big = await fetch(`${base}/echo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"a":"aaaaaaaaaaaaaaaaaaaaaaaaa"}',
    });
    expect(big.status).toBe(413);
    const bigData = await big.json();
    expect(bigData.error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("cors autorise une origine connue, répond au preflight et refuse les autres", async () => {
    const normal = await fetch(`${base}/ok`, { headers: { Origin: origin } });
    expect(normal.headers.get("access-control-allow-origin")).toBe(origin);

    const preflight = await fetch(`${base}/ok`, {
      method: "OPTIONS",
      headers: { Origin: origin },
    });
    expect(preflight.status).toBe(204);

    const other = await fetch(`${base}/ok`, {
      headers: { Origin: "http://autre.com" },
    });
    expect(other.status).toBe(403);
    const otherData = await other.json();
    expect(otherData.error.code).toBe("CORS_FORBIDDEN");
  });

  it("securityHeaders ajoute les en-têtes de la config, même sur un 404", async () => {
    const response = await fetch(`${base}/absent`);
    expect(response.status).toBe(404);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  });
});
