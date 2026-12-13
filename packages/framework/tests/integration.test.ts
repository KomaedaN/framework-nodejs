import { afterEach, describe, expect, it } from "vitest";
import { auth, createToken } from "../src/auth";
import { Kernel } from "../src/kernel";
import { bodyParser } from "../src/middlewares";
import { Route } from "../src/router";
import { testConfig } from "./helpers";

describe("intégration", () => {
  const config = structuredClone(testConfig);
  config.server.port = 3999;
  const base = "http://127.0.0.1:3999/v1";
  let kernel: Kernel;

  afterEach(async () => {
    await kernel.close();
  });

  it("traverse middlewares, routeur, auth et réponse sur un vrai serveur", async () => {
    Route.reset();
    kernel = new Kernel(config);
    kernel.use(bodyParser(config));
    Route.post("/echo/{id}", async (ctx) => ({
      id: ctx.params["id"],
      body: ctx.body,
      user: ctx.user,
    }), auth(config));
    await kernel.listen();

    const refused = await fetch(`${base}/echo/7`, { method: "POST" });
    expect(refused.status).toBe(401);

    const token = createToken(config, { id: "42", role: "user" });
    const response = await fetch(`${base}/echo/7`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ title: "Rome" }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      id: "7",
      body: { title: "Rome" },
      user: { id: "42", role: "user" },
    });

    const missing = await fetch(`${base}/inconnue`);
    expect(missing.status).toBe(404);
  });
});
