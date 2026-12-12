import { createServer } from "node:http";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { saveFile, sendFile } from "../src/files";
import { Kernel } from "../src/kernel";
import { compression } from "../src/middlewares";
import { Route } from "../src/router";
import { testConfig } from "./helpers";

describe("fichiers", () => {
  const config = structuredClone(testConfig);
  config.upload.directory = join(tmpdir(), "uploads-test");
  config.upload.maxSize = 10;
  let server: Server;
  let base: string;

  beforeEach(async () => {
    Route.reset();
    const kernel = new Kernel(config);
    kernel.use(compression());
    Route.post("/upload", (ctx) => saveFile(config, ctx));
    Route.get("/files/{name}", (ctx) =>
      sendFile(config, ctx, String(ctx.params["name"])),
    );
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
    await rm(config.upload.directory, { recursive: true, force: true });
  });

  function upload(type: string, body: string) {
    return fetch(`${base}/upload`, {
      method: "POST",
      headers: { "Content-Type": type },
      body,
    });
  }

  it("enregistre le fichier sous un nom généré puis le renvoie", async () => {
    const saved = await upload("image/png", "image");
    const name = (await saved.json()) as string;
    expect(name).toMatch(/^[0-9a-f-]{36}\.png$/);

    const file = await fetch(`${base}/files/${name}`);
    expect(file.headers.get("content-type")).toBe("image/png");
    expect(await file.text()).toBe("image");
  });

  it("refuse un mauvais type ou un fichier trop gros", async () => {
    expect((await upload("text/html", "x")).status).toBe(415);
    expect((await upload("image/png", "beaucoup trop long")).status).toBe(413);
  });

  it("refuse de sortir du répertoire et les fichiers absents", async () => {
    for (const name of ["%2E", "%2E%2E%2Fsecret", "absent.png"]) {
      expect((await fetch(`${base}/files/${name}`)).status).toBe(404);
    }
  });
});
