import { afterEach, describe, expect, it } from "vitest";
import { Kernel } from "../src/kernel";
import { testConfig } from "./helpers";

describe("Kernel", () => {
  let kernel: Kernel | undefined;

  afterEach(async () => {
    await kernel?.close();
    kernel = undefined;
  });

  it("refuse de démarrer avec un port invalide", async () => {
    kernel = new Kernel({
      ...testConfig,
      server: { hostname: "127.0.0.1", port: 70000 },
    });
    await expect(kernel.listen()).rejects.toThrow("server.port");
  });

  it("démarre puis s'arrête proprement", async () => {
    kernel = new Kernel(testConfig);
    await expect(kernel.listen()).resolves.toBeUndefined();
  });
});
