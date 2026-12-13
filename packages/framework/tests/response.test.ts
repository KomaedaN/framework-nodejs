import { createServer } from "node:http";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { registerSerializer, send } from "../src/response";

describe("send", () => {
  let server: Server;
  let base: string;
  let type: string | undefined;

  beforeEach(async () => {
    type = undefined;
    server = createServer((request, response) => {
      if (type !== undefined) {
        response.setHeader("Content-Type", type);
      }
      send(response, 200, { a: 1 });
      send(response, 500, "ignoré");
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

  it("répond en JSON par défaut et une seule fois", async () => {
    const response = await fetch(base);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/json");
    expect(await response.text()).toBe('{"a":1}');
  });

  it("utilise le sérialiseur du format demandé par le contrôleur", async () => {
    registerSerializer("text/csv", () => "a\n1");
    type = "text/csv";
    const response = await fetch(base);
    expect(response.headers.get("content-type")).toBe("text/csv");
    expect(await response.text()).toBe("a\n1");
  });
});
