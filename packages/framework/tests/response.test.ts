import { createServer } from "node:http";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { registerSerializer, send } from "../src/response";

describe("send", () => {
  let server: Server;
  let base: string;
  let body: unknown;

  beforeEach(async () => {
    server = createServer((request, response) => {
      send(request, response, 200, body);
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

  async function get(accept: string) {
    const response = await fetch(base, { headers: { Accept: accept } });
    return {
      type: response.headers.get("content-type"),
      text: await response.text(),
    };
  }

  it("répond en JSON par défaut", async () => {
    body = { a: 1 };
    const result = await fetch(base);
    expect(result.headers.get("content-type")).toBe("application/json");
    expect(await result.text()).toBe('{"a":1}');
    expect((await get("image/png")).text).toBe('{"a":1}');
  });

  it("répond en texte et en HTML", async () => {
    body = "a<b";
    expect((await get("text/plain")).text).toBe("a<b");
    expect((await get("text/html")).text).toBe("<pre>a&lt;b</pre>");
    body = { a: 1 };
    expect((await get("image/png, text/plain;q=0.9")).text).toBe('{"a":1}');
  });

  it("répond en XML", async () => {
    body = { name: "A&B", tags: ["x", "y"], none: null };
    const result = await get("application/xml");
    expect(result.type).toBe("application/xml");
    expect(result.text).toBe(
      "<response><name>A&amp;B</name><tags><item>x</item><item>y</item></tags><none>null</none></response>",
    );
  });

  it("accepte un sérialiseur enregistré", async () => {
    registerSerializer("text/csv", () => "a,b");
    body = {};
    expect((await get("text/csv")).text).toBe("a,b");
  });
});
